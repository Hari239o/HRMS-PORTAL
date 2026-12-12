const express = require('express');
const prisma = require('../../prisma/client');
const { authenticate } = require('../middleware/auth');
const upload = require('../utils/uploadMiddleware');
const { uploadStreamToGCS, generateSignedUrl } = require('../utils/gcs');
const { DateTime } = require('luxon');

const router = express.Router();

const envLat = parseFloat(process.env.OFFICE_LAT);
const OFFICE_LAT = envLat && envLat !== 17.4392424 ? envLat : 17.4214982;
const envLong = parseFloat(process.env.OFFICE_LONG);
const OFFICE_LONG = envLong && envLong !== 78.3948356 ? envLong : 78.3813982;
const OFFICE_RADIUS = parseFloat(process.env.OFFICE_RADIUS) || 15;

const hasMultiDeviceAccess = (role) => {
  return role === 'admin' || role === 'manager' || role.endsWith('_manager');
};

/**
 * Routing rule:
 * - Employee attendance -> HR + Admin
 * - HR attendance -> Admin only
 */
async function getAttendanceAlertRecipients(actorRole, actorId) {
  const roleFilter = actorRole === 'hr' ? ['admin'] : ['admin', 'hr'];
  const recipients = await prisma.employee.findMany({
    where: { role: { in: roleFilter } },
    select: { id: true }
  });
  return recipients.filter(r => r.id !== actorId);
}

function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371e3; 
  const p1 = lat1 * Math.PI / 180;
  const p2 = lat2 * Math.PI / 180;
  const dp = (lat2 - lat1) * Math.PI / 180;
  const dl = (lon2 - lon1) * Math.PI / 180;

  const a = Math.sin(dp / 2) * Math.sin(dp / 2) +
            Math.cos(p1) * Math.cos(p2) *
            Math.sin(dl / 2) * Math.sin(dl / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

router.post('/checkin', authenticate, upload.single('photo'), async (req, res) => {
  const { latitude, longitude, deviceId } = req.body;
  const employeeId = req.user.id;
  const today = DateTime.now().setZone('Asia/Kolkata').toISODate();
  const now = DateTime.now().setZone('Asia/Kolkata');

  try {
    const emp = await prisma.employee.findUnique({ where: { id: employeeId } });
    if (emp) {
      const enforceDeviceLock = !hasMultiDeviceAccess(emp.role);
      if (enforceDeviceLock) {
        if (!emp.deviceId && deviceId) {
          await prisma.employee.update({ where: { id: employeeId }, data: { deviceId } });
        } else if (emp.deviceId && deviceId && emp.deviceId !== deviceId) {
          return res.status(403).json({ error: 'Device Lock Violation. Contact Admin to unpair previous device.' });
        }
      }
    }

    const existing = await prisma.attendance.findFirst({
      where: { employeeId, date: today }
    });
    if (existing && existing.checkInLatitude != null) {
      return res.status(400).json({ error: 'Already checked in today' });
    }

    if (!latitude || !longitude) {
      return res.status(400).json({ error: 'Geolocation data required to verify office presence.' });
    }

    const officeLat = OFFICE_LAT;
    const officeLong = OFFICE_LONG;
    const radius = OFFICE_RADIUS;
    const distance = getDistance(parseFloat(latitude), parseFloat(longitude), officeLat, officeLong);

    if (req.user.role !== 'admin' && Math.round(distance) > radius) {
      return res.status(400).json({ error: `Geofencing failure: You are out of office range (${Math.round(distance)}m). Required: ${radius}m. Your Exact GPS: ${latitude}, ${longitude}` });
    }

    let officeStartTime = '11:00';
    let officeEndTime = '20:00';
    try {
      const settingsDoc = await prisma.setting.findUnique({ where: { key: 'general' } });
      if (settingsDoc) {
        const settingsData = settingsDoc.value;
        if (settingsData.officeStartTime) officeStartTime = settingsData.officeStartTime;
        if (settingsData.officeEndTime) officeEndTime = settingsData.officeEndTime;
      }
    } catch (e) {
      console.error('Failed to fetch settings:', e);
    }

    const [startHour, startMinute] = officeStartTime.split(':').map(Number);
    const [endHour, endMinute] = officeEndTime.split(':').map(Number);
    const shiftStart = now.set({ hour: startHour, minute: startMinute, second: 0, millisecond: 0 });
    const shiftEnd = now.set({ hour: endHour, minute: endMinute, second: 0, millisecond: 0 });
    const allowedStart = shiftStart.minus({ hours: 2 });

    if (now < allowedStart || now > shiftEnd) {
      return res.status(400).json({ error: `Attendance can only be taken between ${officeStartTime} (allowed 2 hrs early) and ${officeEndTime}.` });
    }

    const maxPossibleHours = shiftEnd.diff(now, 'hours').hours;
    let status = 'Present';
    const limitTime = shiftStart.plus({ minutes: 5 });
    
    if (now > limitTime) {
      status = 'Half Day';
    } else if (maxPossibleHours < 5) {
      status = 'Absent';
    }

    let gcsPath = null;
    if (req.file) {
      gcsPath = await uploadStreamToGCS(req.file, 'attendance_photos');
      await prisma.fileMetadata.create({
        data: {
          originalName: req.file.originalname,
          mimeType: req.file.mimetype,
          size: req.file.size,
          gcsPath: gcsPath,
          uploadedBy: employeeId,
          entityType: 'Attendance',
          entityId: employeeId
        }
      });
    }

    const newAttendance = existing
      ? await prisma.attendance.update({
          where: { id: existing.id },
          data: {
            checkIn: now.toJSDate(),
            checkInPhoto: gcsPath,
            checkInLatitude: parseFloat(latitude),
            checkInLongitude: parseFloat(longitude),
            status
          }
        })
      : await prisma.attendance.create({
          data: {
            employeeId,
            date: today,
            checkIn: now.toJSDate(),
            checkInPhoto: gcsPath,
            checkInLatitude: parseFloat(latitude),
            checkInLongitude: parseFloat(longitude),
            status
          }
        });

    try {
      const recipients = await getAttendanceAlertRecipients(req.user.role, employeeId);
      const timeFormatted = now.toLocaleString({ hour: '2-digit', minute: '2-digit' });
      const msgContent = `[Darwin Bot] 🔔 Automated Alert: ${req.user.name} checked in successfully at ${timeFormatted} from location: https://maps.google.com/?q=${latitude},${longitude}. Status: ${status}`;
      for (const recipient of recipients) {
        await prisma.notification.create({
          data: {
            userId: recipient.id,
            title: `${req.user.role === 'hr' ? 'HR ' : ''}Checked In`,
            message: `${req.user.name} checked in at ${timeFormatted} (${status}).`,
            type: 'attendance_alert',
            data: { employeeId, status, date: today, latitude, longitude }
          }
        });
        await prisma.message.create({
          data: {
            senderId: 'system_bot',
            senderName: 'Geonixa Bot',
            senderRole: 'system',
            receiverId: recipient.id,
            conversationId: employeeId,
            content: msgContent
          }
        });
      }
    } catch (e) {
      console.error('Failed to send attendance check-in alert:', e);
    }
    await prisma.notification.create({ data: { userId: employeeId, title: 'Checked In Successfully', message: `You have checked in at ${now.toLocaleString({ hour: '2-digit', minute: '2-digit' })}. Status: ${status}`, type: 'attendance' } });
    res.status(201).json({ id: newAttendance.id, employeeId, date: today, status });
  } catch (error) {
    console.error('Checkin Error:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/checkout', authenticate, upload.single('photo'), async (req, res) => {
  const { latitude, longitude } = req.body;
  const employeeId = req.user.id;
  const today = DateTime.now().setZone('Asia/Kolkata').toISODate();
  const now = DateTime.now().setZone('Asia/Kolkata');

  try {
    const attendance = await prisma.attendance.findFirst({
      where: { employeeId, date: today }
    });

    if (!attendance) return res.status(400).json({ error: 'No check-in found for today' });
    if (attendance.checkOut) return res.status(400).json({ error: 'Already checked out today' });
    if (!latitude || !longitude) {
      return res.status(400).json({ error: 'Geolocation data required to verify office presence.' });
    }

    const officeLat = OFFICE_LAT;
    const officeLong = OFFICE_LONG;
    const radius = OFFICE_RADIUS;
    const distance = getDistance(parseFloat(latitude), parseFloat(longitude), officeLat, officeLong);

    if (req.user.role !== 'admin' && Math.round(distance) > radius) {
      return res.status(400).json({ error: `Geofencing failure: You are out of office range for checkout (${Math.round(distance)}m). Required: ${radius}m. Your Exact GPS: ${latitude}, ${longitude}` });
    }



    const checkInTime = DateTime.fromJSDate(attendance.checkIn).setZone('Asia/Kolkata');
    const durationHours = now.diff(checkInTime, 'hours').hours;

    let finalStatus = attendance.status; 

    if (finalStatus === 'Present') {
      if (durationHours < 5) {
        finalStatus = 'Absent';
      } else if (durationHours < 8) {
        finalStatus = 'Half Day';
      }
    } else if (finalStatus === 'Half Day') {
       if (durationHours < 5) {
         finalStatus = 'Absent'; 
       }
    }

    let gcsPath = null;
    if (req.file) {
      gcsPath = await uploadStreamToGCS(req.file, 'attendance_photos');
      await prisma.fileMetadata.create({
        data: {
          originalName: req.file.originalname,
          mimeType: req.file.mimetype,
          size: req.file.size,
          gcsPath: gcsPath,
          uploadedBy: employeeId,
          entityType: 'Attendance',
          entityId: attendance.id
        }
      });
    }

    await prisma.attendance.update({
      where: { id: attendance.id },
      data: {
        checkOut: now.toJSDate(),
        checkOutPhoto: gcsPath,
        checkOutLatitude: parseFloat(latitude),
        checkOutLongitude: parseFloat(longitude),
        status: finalStatus
      }
    });

    try {
      const recipients = await getAttendanceAlertRecipients(req.user.role, employeeId);
      const timeFormatted = now.toLocaleString({ hour: '2-digit', minute: '2-digit' });
      const msgContent = `[Darwin Bot] 🔔 Automated Alert: ${req.user.name} checked out successfully at ${timeFormatted} from location: https://maps.google.com/?q=${latitude},${longitude}.`;
      for (const recipient of recipients) {
        await prisma.notification.create({
          data: {
            userId: recipient.id,
            title: `${req.user.role === 'hr' ? 'HR ' : ''}Checked Out`,
            message: `${req.user.name} checked out at ${timeFormatted} (${finalStatus}).`,
            type: 'attendance_alert',
            data: { employeeId, status: finalStatus, date: today, latitude, longitude }
          }
        });
        await prisma.message.create({
          data: {
            senderId: 'system_bot',
            senderName: 'Geonixa Bot',
            senderRole: 'system',
            receiverId: recipient.id,
            conversationId: employeeId,
            content: msgContent
          }
        });
      }
    } catch (e) {
      console.error('Failed to send attendance check-out alert:', e);
    }

    await prisma.notification.create({ data: { userId: employeeId, title: 'Checked Out Successfully', message: `You have checked out at ${now.toLocaleString({ hour: '2-digit', minute: '2-digit' })}. Status: ${finalStatus}. How was your day? We hope you had a great one! Take some rest and see you tomorrow!`, type: 'attendance' } });
    res.json({ message: 'Checked out successfully' });
  } catch (error) {
    console.error('Checkout Error:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/manual', authenticate, async (req, res) => {
  if (req.user.role !== 'admin' && req.user.role !== 'hr') {
    return res.status(403).json({ error: 'Only HR or Admin can record manual attendance' });
  }

  const { employeeId, date, status } = req.body;
  if (!employeeId || !date || !['Present', 'Half Day', 'Absent'].includes(status)) {
    return res.status(400).json({ error: 'Valid employeeId, date (YYYY-MM-DD), and status (Present, Half Day, Absent) are required' });
  }

  try {
    const targetEmp = await prisma.employee.findUnique({ where: { id: employeeId }, select: { id: true, name: true, role: true } });
    if (!targetEmp) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    if (req.user.role !== 'admin' && (employeeId === req.user.id || targetEmp.role === 'hr' || targetEmp.role === 'admin')) {
      return res.status(403).json({ error: 'HR attendance can only be managed by Admin.' });
    }

    const existing = await prisma.attendance.findFirst({ where: { employeeId, date } });
    if (existing) {
      const legacyManualMarked = Boolean(existing.adminEdited && existing.checkInLatitude == null);
      const alreadyHrMarked = Boolean(existing.hrStatus) || legacyManualMarked;

      if (alreadyHrMarked && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'HR manual attendance is already marked and locked. Only Admin can change it.' });
      }

      if (req.user.role === 'admin') {
        const updateData = {
          hrStatus: status,
          hrMarkedBy: req.user.name || req.user.id,
          hrMarkedAt: new Date(),
          adminEdited: true
        };
        if (existing.checkInLatitude == null) {
          updateData.status = status;
        }
        const updated = await prisma.attendance.update({
          where: { id: existing.id },
          data: updateData
        });
        return res.json({ message: 'Attendance updated by Admin', record: updated });
      }

      // Employee already punched in by app GPS; HR marks independent HR cross-check status ONCE
      const updated = await prisma.attendance.update({
        where: { id: existing.id },
        data: {
          hrStatus: status,
          hrMarkedBy: req.user.name || req.user.id,
          hrMarkedAt: new Date()
        }
      });
      return res.json({ message: 'HR manual attendance saved & locked', record: updated });
    }

    const today = DateTime.now().setZone('Asia/Kolkata').toISODate();
    const checkInDate = date === today
      ? DateTime.now().setZone('Asia/Kolkata').toJSDate()
      : DateTime.fromISO(date, { zone: 'Asia/Kolkata' }).set({ hour: 11, minute: 0, second: 0, millisecond: 0 }).toJSDate();

    const created = await prisma.attendance.create({
      data: {
        employeeId,
        date,
        status,
        hrStatus: status,
        hrMarkedBy: req.user.name || req.user.id,
        hrMarkedAt: new Date(),
        checkIn: checkInDate,
        adminEdited: true
      }
    });

    return res.status(201).json({ message: 'Attendance marked and locked', record: created });
  } catch (err) {
    console.error('Manual Attendance Error:', err);
    return res.status(500).json({ error: err.message });
  }
});

router.put('/:id/status', authenticate, async (req, res) => {
  if (req.user.role !== 'admin' && req.user.role !== 'hr') {
    return res.status(403).json({ error: 'Only HR or Admin can modify attendance' });
  }
  
  const { id } = req.params;
  const { status } = req.body;
  
  if (!['Present', 'Absent', 'Half Day'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  
  try {
    if (id.startsWith('absent_') || id.startsWith('dummy-')) {
      let employeeId, date;
      if (id.startsWith('absent_')) {
        const parts = id.split('_');
        employeeId = parts[1];
        date = parts.slice(2).join('_');
      } else {
        const parts = id.split('-');
        employeeId = parts[1];
        date = parts.slice(2).join('-');
      }

      const targetEmp = await prisma.employee.findUnique({ where: { id: employeeId }, select: { role: true } });
      if (req.user.role !== 'admin' && (employeeId === req.user.id || targetEmp?.role === 'hr' || targetEmp?.role === 'admin')) {
        return res.status(403).json({ error: 'HR attendance can only be modified by Admin.' });
      }

      const alreadyExists = await prisma.attendance.findFirst({ where: { employeeId, date } });
      if (alreadyExists) {
        if (req.user.role !== 'admin') {
          return res.status(403).json({ error: 'Attendance already taken and locked. Only Admin can change it.' });
        }
        await prisma.attendance.update({
          where: { id: alreadyExists.id },
          data: { status, adminEdited: true }
        });
        return res.json({ message: 'Status updated', id: alreadyExists.id, status });
      }
      
      const newAttendance = await prisma.attendance.create({
        data: {
          employeeId,
          date,
          status,
          checkIn: DateTime.fromISO(date, { zone: 'Asia/Kolkata' }).set({ hour: 11, minute: 0, second: 0 }).toJSDate(),
          adminEdited: true
        }
      });
      return res.json({ message: 'Status updated', id: newAttendance.id, status });
    } else {
      const existingAtt = await prisma.attendance.findUnique({
        where: { id },
        include: { employee: { select: { role: true } } }
      });
      if (!existingAtt) return res.status(404).json({ error: 'Attendance record not found' });
      // Once taken/recorded in DB, ONLY Admin can change it
      if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Attendance is already taken and locked. Only Admin can change it.' });
      }

      await prisma.attendance.update({
        where: { id },
        data: { status, adminEdited: true }
      });
      return res.json({ message: 'Status updated', id, status });
    }
  } catch (err) {
    console.error('Update Status Error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/', authenticate, async (req, res) => {
  const { role, id } = req.user;
  try {
    let attendance = [];
    const date45DaysAgo = new Date();
    date45DaysAgo.setDate(date45DaysAgo.getDate() - 45);
    const dateString45DaysAgo = date45DaysAgo.toISOString().split('T')[0];

    if (role === 'admin') {
      attendance = await prisma.attendance.findMany({
        where: { date: { gte: dateString45DaysAgo } },
        orderBy: { checkIn: 'desc' },
        include: { employee: { select: { id: true, name: true, email: true, department: true, role: true } } }
      });
    } else if (role === 'hr') {
      // HR sees non-HR employees + own personal attendance; HR attendance is managed by Admin only
      attendance = await prisma.attendance.findMany({
        where: {
          date: { gte: dateString45DaysAgo },
          OR: [
            { employeeId: id },
            { employee: { role: { notIn: ['admin', 'hr'] } } }
          ]
        },
        orderBy: { checkIn: 'desc' },
        include: { employee: { select: { id: true, name: true, email: true, department: true, role: true } } }
      });
    } else {
      attendance = await prisma.attendance.findMany({
        where: { employeeId: id, date: { gte: dateString45DaysAgo } },
        include: { employee: { select: { id: true, name: true, email: true, department: true, role: true } } },
        orderBy: { checkIn: 'desc' }
      });
    }
    
    const officeLat = OFFICE_LAT;
    const officeLong = OFFICE_LONG;
    const officeEndTime = '20:00';
    const [endHour, endMinute] = officeEndTime.split(':').map(Number);
    const afterOffice = DateTime.now().setZone('Asia/Kolkata').set({ hour: endHour, minute: endMinute, second: 0, millisecond: 0 });
    const currentTime = DateTime.now().setZone('Asia/Kolkata');
    const today = currentTime.toISODate();

    const holidaysData = await prisma.holiday.findMany();
    const holidaysSet = new Set(holidaysData.map(h => h.date.toISOString().split('T')[0]));

    const pastDates = [];
    for (let i = 0; i <= 45; i++) {
      const d = currentTime.minus({ days: i });
      pastDates.push({ date: d.toISODate(), isToday: i === 0, dateTime: d.startOf('day'), weekdayName: d.weekdayLong });
    }

    if (role === 'admin' || role === 'hr') {
      const empWhere = role === 'admin'
        ? {}
        : { OR: [{ id }, { role: { notIn: ['admin', 'hr'] } }] };
      const allEmployees = await prisma.employee.findMany({ where: empWhere });
      
      const attendanceMap = new Set(attendance.map(a => `${a.employeeId}_${a.date}`));

      allEmployees.forEach((emp) => {
        pastDates.forEach(({ date, isToday }) => {
          if (isToday && currentTime <= afterOffice) return; 
          
          const key = `${emp.id}_${date}`;
          if (!attendanceMap.has(key)) {
            const isWeekOffOrHoliday = holidaysSet.has(date);
            attendance.push({
              id: `absent_${emp.id}_${date}`,
              employeeId: emp.id,
              date: date,
              status: isWeekOffOrHoliday ? 'Weekly Off (Present)' : 'Absent',
              checkIn: null,
              checkOut: null,
              employee: emp
            });
          }
        });
      });
    } else {
      const emp = await prisma.employee.findUnique({ where: { id } });
      const attendanceMap = new Set(attendance.map(a => a.date));

      pastDates.forEach(({ date, isToday, dateTime, weekdayName }) => {
        if (isToday && currentTime <= afterOffice) return;
        
        if (!attendanceMap.has(date)) {
          const isWeekOffOrHoliday = holidaysSet.has(date);
          attendance.push({
            id: `absent_${id}_${date}`,
            employeeId: id,
            date: date,
            status: isWeekOffOrHoliday ? 'Weekly Off (Present)' : 'Absent',
            checkIn: null,
            checkOut: null,
            employee: emp
          });
        }
      });
    }

    const formatted = await Promise.all(attendance.map(async a => {
      const checkInLat = a.checkInLatitude != null ? parseFloat(a.checkInLatitude) : null;
      const checkInLong = a.checkInLongitude != null ? parseFloat(a.checkInLongitude) : null;
      const checkOutLat = a.checkOutLatitude != null ? parseFloat(a.checkOutLatitude) : null;
      const checkOutLong = a.checkOutLongitude != null ? parseFloat(a.checkOutLongitude) : null;

      const checkInDistance = checkInLat != null && checkInLong != null
        ? Math.round(getDistance(checkInLat, checkInLong, officeLat, officeLong))
        : null;
      const checkOutDistance = checkOutLat != null && checkOutLong != null
        ? Math.round(getDistance(checkOutLat, checkOutLong, officeLat, officeLong))
        : null;

      let effectiveStatus = a.status;
      
      if (!a.checkOut && a.checkIn && !a.adminEdited) {
        const isPastDay = a.date < today;
        const isTodayAfterOffice = false; // Checkout allowed till midnight
        if (isPastDay || isTodayAfterOffice) {
          effectiveStatus = 'Absent';
          if (a.status !== 'Absent' && a.id && !a.id.toString().startsWith('absent_')) {
            prisma.attendance.update({
              where: { id: a.id },
              data: { status: 'Absent' }
            }).catch(err => {
              console.error(`Failed to auto-update forgotten checkout status for doc ${a.id}:`, err);
            });
          }
        } else {
           effectiveStatus = a.status;
        }
      }

      return {
        ...a,
        status: effectiveStatus,
        checkInPhoto: a.checkInPhoto || null,
        checkOutPhoto: a.checkOutPhoto || null,
        employee: { name: a.employee?.name || 'Unknown', department: a.employee?.department || 'Unknown', role: a.employee?.role || 'employee' },
        checkInLocation: checkInLat != null ? { latitude: checkInLat, longitude: checkInLong } : null,
        checkOutLocation: checkOutLat != null ? { latitude: checkOutLat, longitude: checkOutLong } : null,
        checkInDistance,
        checkOutDistance,
        officeLocation: { latitude: officeLat, longitude: officeLong },
      };
    }));
    formatted.sort((a, b) => new Date(b.date) - new Date(a.date));
    res.json(formatted);
  } catch (error) {
    console.error('Get Attendance Error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
