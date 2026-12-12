const ExcelJS = require('exceljs');
const express = require('express');
const prisma = require('../../prisma/client');
const { authenticate, authorize } = require('../middleware/auth');
const { DateTime } = require('luxon');
const PDFDocument = require('pdfkit');
const { generateSignedUrl } = require('../utils/gcs');

const router = express.Router();

const getWorkforceWhere = (viewerRole) => (
  viewerRole === 'hr' ? { role: { notIn: ['admin', 'hr'] } } : { role: { not: 'admin' } }
);

router.get('/dashboard-stats', authenticate, authorize(['admin', 'hr']), async (req, res) => {
  const today = DateTime.now().setZone('Asia/Kolkata').toISODate();
  const workforceWhere = getWorkforceWhere(req.user.role);
  try {
    const workforceEmployees = await prisma.employee.findMany({
      where: workforceWhere,
      select: { id: true, name: true }
    });
    const workforceIds = new Set(workforceEmployees.map(e => e.id));
    const totalEmployees = workforceEmployees.length;

    const attendanceRecords = await prisma.attendance.findMany({
      where: { date: today },
      include: { employee: { select: { id: true, name: true } } }
    });
    
    let presentTodayList = [];
    let halfDaysTodayList = [];
    const attendedEmpIds = new Set();
    
    attendanceRecords.forEach(data => {
      if (!workforceIds.has(data.employeeId)) return;
      const empName = data.employee?.name || 'Unknown';
      if (data.status === 'Present') {
        presentTodayList.push({ id: data.employeeId, name: empName });
        attendedEmpIds.add(data.employeeId);
      } else if (data.status === 'Half Day' || data.status === 'Late') {
        halfDaysTodayList.push({ id: data.employeeId, name: empName, status: data.status });
        attendedEmpIds.add(data.employeeId);
      }
    });

    const absentTodayList = workforceEmployees
      .filter(emp => !attendedEmpIds.has(emp.id))
      .map(emp => ({ id: emp.id, name: emp.name }));

    const leavesTodayRecords = await prisma.leave.findMany({
      where: {
        status: 'Approved',
        fromDate: { lte: new Date(`${today}T23:59:59Z`) },
        toDate: { gte: new Date(`${today}T00:00:00Z`) }
      },
      include: { employee: { select: { id: true, name: true } } }
    });
    
    const leavesTodayList = leavesTodayRecords
      .filter(l => workforceIds.has(l.employeeId))
      .map(l => ({ id: l.employeeId, name: l.employee?.name || 'Unknown', type: l.type }));

    res.json({
      totalEmployees,
      presentToday: presentTodayList.length,
      halfDaysToday: halfDaysTodayList.length,
      absentToday: absentTodayList.length,
      leavesToday: leavesTodayList.length,
      presentTodayList,
      halfDaysTodayList,
      absentTodayList,
      leavesTodayList
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/analytics/monthly', authenticate, authorize(['admin', 'hr']), async (req, res) => {
  const { month, year } = req.query;
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const endDate = DateTime.fromISO(startDate).plus({ months: 1 }).minus({ days: 1 }).toISODate();

  try {
    const attWhere = {
      date: {
        gte: startDate,
        lte: endDate
      }
    };
    if (req.user.role === 'hr') {
      attWhere.employee = { role: { notIn: ['admin', 'hr'] } };
    }
    const attendanceRecords = await prisma.attendance.findMany({
      where: attWhere
    });

    const stats = { Present: 0, 'Half Day': 0, Absent: 0 };
    attendanceRecords.forEach(doc => {
      const status = doc.status;
      if (stats[status] !== undefined) {
        stats[status]++;
      }
    });

    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/monthly', authenticate, authorize(['admin', 'hr']), async (req, res) => {
    const { month, year, department } = req.query;
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = DateTime.fromISO(startDate).plus({ months: 1 }).minus({ days: 1 }).toISODate();

  try {
    let whereClause = getWorkforceWhere(req.user.role);
    if (department && department !== 'All') {
      whereClause.department = department;
    }
    const employees = await prisma.employee.findMany({ where: whereClause });

    const allAttendance = await prisma.attendance.findMany({
      where: {
        date: {
          gte: startDate,
          lte: endDate
        }
      }
    });

    const allLeaves = await prisma.leave.findMany({
      where: { status: 'Approved' }
    });

    const report = employees.map(emp => {
      const attendance = allAttendance.filter(a => a.employeeId === emp.id);
      
      const leaves = allLeaves.filter(l => {
        if (l.employeeId !== emp.id) return false;
        const fromDate = DateTime.fromJSDate(l.fromDate).toISODate();
        const toDate = DateTime.fromJSDate(l.toDate).toISODate();
        return (fromDate >= startDate && fromDate <= endDate) || (toDate >= startDate && toDate <= endDate);
      });

      return {
        id: emp.id,
        name: emp.name,
        email: emp.email,
        department: emp.department,
        attendance,
        leaves
      };
    });

    res.json(report);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/taskbox-attendance', authenticate, authorize(['admin', 'hr']), async (req, res) => {
  try {
    const nowIst = DateTime.now().setZone('Asia/Kolkata');
    const yearNum = Number(req.query.year) || nowIst.year;
    const monthNum = Number(req.query.month) || nowIst.month;
    const startDt = DateTime.fromObject({ year: yearNum, month: monthNum, day: 1 }, { zone: 'Asia/Kolkata' });
    const startDate = startDt.toISODate();
    const endDate = startDt.endOf('month').toISODate();
    const daysInMonth = startDt.daysInMonth;
    const today = nowIst.toISODate();

    const workforceWhere = getWorkforceWhere(req.user.role);
    const employeesRaw = await prisma.employee.findMany({
      where: workforceWhere,
      orderBy: { name: 'asc' },
      select: { id: true, name: true, email: true, role: true, department: true, avatar: true, empId: true, designation: true }
    });

    const employees = await Promise.all(employeesRaw.map(async emp => ({
      ...emp,
      avatar: emp.avatar ? await generateSignedUrl(emp.avatar, 60 * 24).catch(() => '') : ''
    })));
    const empIds = employees.map(e => e.id);

    const [recordsRaw, holidaysRaw, approvedLeavesRaw] = await Promise.all([
      prisma.attendance.findMany({
        where: {
          employeeId: { in: empIds },
          date: { gte: startDate, lte: endDate }
        }
      }),
      prisma.holiday.findMany(),
      prisma.leave.findMany({
        where: {
          status: 'Approved',
          employeeId: { in: empIds },
          fromDate: { lte: new Date(`${endDate}T23:59:59Z`) },
          toDate: { gte: new Date(`${startDate}T00:00:00Z`) }
        }
      })
    ]);

    const records = recordsRaw.map(r => {
      const hasPunchIn = Boolean(r.checkInLatitude !== null && r.checkInLatitude !== undefined);
      const legacyManualOnly = Boolean(!hasPunchIn && r.adminEdited && !r.hrStatus);
      const employeeStatus = hasPunchIn
        ? r.status
        : (!r.adminEdited ? r.status : 'Not Punched');
      const hrStatus = r.hrStatus || (legacyManualOnly ? r.status : null);
      const hrLocked = Boolean(hrStatus);
      const isMismatch = Boolean(hrStatus && hasPunchIn && hrStatus !== employeeStatus);

      let durationMinutes = 0;
      if (hasPunchIn && r.checkIn && r.checkOut) {
        durationMinutes = Math.max(0, Math.round((new Date(r.checkOut).getTime() - new Date(r.checkIn).getTime()) / 60000));
      } else if (hasPunchIn && r.checkIn && r.date === today) {
        durationMinutes = Math.max(0, Math.round((Date.now() - new Date(r.checkIn).getTime()) / 60000));
      }
      return {
        id: r.id,
        employeeId: r.employeeId,
        date: r.date,
        status: employeeStatus,
        employeeStatus,
        hrStatus,
        hrMarkedBy: r.hrMarkedBy || null,
        hrMarkedAt: r.hrMarkedAt || null,
        hrLocked,
        isMismatch,
        checkIn: hasPunchIn ? r.checkIn : null,
        checkOut: hasPunchIn ? (r.checkOut || null) : null,
        hasPunchIn,
        durationMinutes
      };
    });

    const holidays = holidaysRaw
      .map(h => ({ id: h.id, name: h.name, date: h.date.toISOString().split('T')[0], type: h.type }))
      .filter(h => h.date >= startDate && h.date <= endDate);

    const approvedLeaves = approvedLeavesRaw.map(l => ({
      id: l.id,
      employeeId: l.employeeId,
      type: l.type,
      fromDate: l.fromDate.toISOString().split('T')[0],
      toDate: l.toDate.toISOString().split('T')[0]
    }));

    res.json({
      month: monthNum,
      year: yearNum,
      daysInMonth,
      today,
      employees,
      records,
      holidays,
      approvedLeaves
    });
  } catch (error) {
    console.error('Taskbox Attendance Error:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/export', authenticate, authorize(['admin', 'hr']), async (req, res) => {
  try {
    const { month, year, employeeId } = req.query;
    const format = (req.query.format || 'excel').toLowerCase();
    const nowIst = DateTime.now().setZone('Asia/Kolkata');
    const yearNum = Number(year) || nowIst.year;
    const monthNum = Number(month) || nowIst.month;
    const startDt = DateTime.fromObject({ year: yearNum, month: monthNum, day: 1 }, { zone: 'Asia/Kolkata' });
    const startDate = startDt.toISODate();
    const endDate = startDt.endOf('month').toISODate();

    // If exporting a specific employee, build full date-wise monthly rows
    if (employeeId) {
      const targetEmp = await prisma.employee.findUnique({ where: { id: employeeId } });
      if (!targetEmp) return res.status(404).json({ error: 'Employee not found' });
      if (req.user.role === 'hr' && (targetEmp.role === 'hr' || targetEmp.role === 'admin' || targetEmp.id === req.user.id)) {
        return res.status(403).json({ error: 'HR attendance can only be exported by Admin.' });
      }

      const [empAttendance, holidaysRaw, leavesRaw] = await Promise.all([
        prisma.attendance.findMany({
          where: { employeeId, date: { gte: startDate, lte: endDate } },
          orderBy: { date: 'asc' }
        }),
        prisma.holiday.findMany(),
        prisma.leave.findMany({
          where: {
            employeeId,
            status: 'Approved',
            fromDate: { lte: new Date(`${endDate}T23:59:59Z`) },
            toDate: { gte: new Date(`${startDate}T00:00:00Z`) }
          }
        })
      ]);

      const attByDate = new Map(empAttendance.map(a => [a.date, a]));
      const holidayByDate = new Map(holidaysRaw.map(h => [h.date.toISOString().split('T')[0], h.name]));
      const rows = [];
      let empPresentCnt = 0, empHalfCnt = 0, hrPresentCnt = 0, hrHalfCnt = 0, hrAbsentCnt = 0, mismatchCnt = 0, totalMins = 0;

      for (let d = 1; d <= startDt.daysInMonth; d++) {
        const dt = startDt.set({ day: d });
        const dateStr = dt.toISODate();
        const rec = attByDate.get(dateStr);
        const holidayName = holidayByDate.get(dateStr);
        const onLeave = leavesRaw.find(l => dateStr >= l.fromDate.toISOString().split('T')[0] && dateStr <= l.toDate.toISOString().split('T')[0]);

        let empStatus = 'Not Punched';
        let hrStatusStr = 'Pending';
        let crossCheck = '--';
        let checkInStr = '--';
        let checkOutStr = '--';
        let hoursStr = '0.00';

        if (rec) {
          const hasPunchIn = Boolean(rec.checkInLatitude !== null && rec.checkInLatitude !== undefined);
          empStatus = hasPunchIn ? rec.status : (!rec.adminEdited ? rec.status : 'Not Punched');
          const manualStatus = rec.hrStatus || (rec.adminEdited && !hasPunchIn ? rec.status : null);
          hrStatusStr = manualStatus || 'Pending';

          checkInStr = hasPunchIn && rec.checkIn
            ? DateTime.fromJSDate(rec.checkIn).setZone('Asia/Kolkata').toFormat('hh:mm a')
            : '--';
          checkOutStr = hasPunchIn && rec.checkOut
            ? DateTime.fromJSDate(rec.checkOut).setZone('Asia/Kolkata').toFormat('hh:mm a')
            : '--';

          if (hasPunchIn && rec.checkIn && rec.checkOut) {
            const mins = Math.max(0, Math.round((new Date(rec.checkOut).getTime() - new Date(rec.checkIn).getTime()) / 60000));
            totalMins += mins;
            hoursStr = (mins / 60).toFixed(2);
          }

          if (empStatus === 'Present' || empStatus === 'Weekly Off (Present)') empPresentCnt++;
          else if (empStatus === 'Half Day') empHalfCnt++;

          if (manualStatus === 'Present') hrPresentCnt++;
          else if (manualStatus === 'Half Day') hrHalfCnt++;
          else if (manualStatus === 'Absent') hrAbsentCnt++;

          if (hasPunchIn && manualStatus) {
            if (empStatus === manualStatus) crossCheck = 'Match';
            else { crossCheck = 'Mismatch'; mismatchCnt++; }
          } else if (manualStatus) {
            crossCheck = 'HR Only';
          } else if (hasPunchIn) {
            crossCheck = 'App Only';
          }
        } else if (holidayName) {
          empStatus = `Holiday (${holidayName})`;
          hrStatusStr = 'Holiday';
        } else if (onLeave) {
          empStatus = `On Leave (${onLeave.type})`;
          hrStatusStr = 'On Leave';
        } else if (dt.weekday === 7) {
          empStatus = 'Sunday';
          hrStatusStr = 'Sunday';
        }

        rows.push({
          date: dateStr,
          day: dt.weekdayShort,
          empStatus,
          hrStatus: hrStatusStr,
          crossCheck,
          checkIn: checkInStr,
          checkOut: checkOutStr,
          hours: hoursStr
        });
      }

      const safeName = (targetEmp.name || 'Employee').replace(/[^a-zA-Z0-9_-]/g, '_');
      const fileBase = `${safeName}_${startDt.toFormat('MMM_yyyy')}`;

      if (format === 'pdf') {
        const doc = new PDFDocument({ size: 'A4', margin: 28 });
        const chunks = [];
        doc.on('data', c => chunks.push(c));
        doc.on('end', () => {
          const pdfBuffer = Buffer.concat(chunks);
          res.setHeader('Content-Type', 'application/pdf');
          res.setHeader('Content-Disposition', `attachment; filename="${fileBase}.pdf"`);
          res.send(pdfBuffer);
        });

        // Clean Geonixa Brand Header
        doc.rect(0, 0, doc.page.width, 6).fill('#ff5a1f');
        doc.font('Helvetica-Bold').fontSize(17).fillColor('#0f172a').text(`${targetEmp.name} — Attendance & HR Cross-Check`, 28, 22);
        doc.font('Helvetica').fontSize(9.5).fillColor('#64748b').text(
          `${targetEmp.department || 'Staff'} • ${targetEmp.empId || targetEmp.email} • ${startDt.toFormat('MMMM yyyy')}`,
          28, 43
        );

        // Summary box
        doc.roundedRect(28, 64, doc.page.width - 56, 36, 6).fillAndStroke('#f8fafc', '#e2e8f0');
        doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#0f172a').text(
          `App Punched: ${empPresentCnt}P / ${empHalfCnt}H   |   HR Manual: ${hrPresentCnt}P / ${hrHalfCnt}H / ${hrAbsentCnt}A   |   Mismatches: ${mismatchCnt}   |   Hours: ${(totalMins / 60).toFixed(1)}h`,
          38, 77
        );

        let y = 112;
        const cols = [
          { label: 'Date', x: 28, w: 66 },
          { label: 'Day', x: 94, w: 34 },
          { label: 'Employee App', x: 128, w: 108 },
          { label: 'Check In', x: 236, w: 60 },
          { label: 'Check Out', x: 296, w: 60 },
          { label: 'Hours', x: 356, w: 42 },
          { label: 'HR Manual', x: 398, w: 80 },
          { label: 'Cross-Check', x: 478, w: 88 }
        ];

        const drawHeader = (topY) => {
          doc.rect(28, topY, doc.page.width - 56, 20).fill('#0f172a');
          doc.font('Helvetica-Bold').fontSize(8).fillColor('#ffffff');
          cols.forEach(c => doc.text(c.label, c.x + 4, topY + 6, { width: c.w - 6 }));
        };

        drawHeader(y);
        y += 22;

        rows.forEach((r, idx) => {
          if (y > doc.page.height - 45) {
            doc.addPage();
            y = 28;
            drawHeader(y);
            y += 22;
          }
          if (idx % 2 === 1) {
            doc.rect(28, y - 2, doc.page.width - 56, 18).fill('#f8fafc');
          }
          doc.font('Helvetica').fontSize(8).fillColor('#1e293b');
          doc.text(r.date, cols[0].x + 4, y + 2, { width: cols[0].w - 6 });
          doc.text(r.day, cols[1].x + 4, y + 2, { width: cols[1].w - 6 });
          doc.text(r.empStatus, cols[2].x + 4, y + 2, { width: cols[2].w - 6 });
          doc.text(r.checkIn, cols[3].x + 4, y + 2, { width: cols[3].w - 6 });
          doc.text(r.checkOut, cols[4].x + 4, y + 2, { width: cols[4].w - 6 });
          doc.text(r.hours, cols[5].x + 4, y + 2, { width: cols[5].w - 6 });
          doc.text(r.hrStatus, cols[6].x + 4, y + 2, { width: cols[6].w - 6 });
          doc.text(r.crossCheck, cols[7].x + 4, y + 2, { width: cols[7].w - 6 });
          y += 18;
        });

        doc.end();
        return;
      }

      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet(startDt.toFormat('MMM yyyy'));
      sheet.addRow([`${targetEmp.name} (${targetEmp.department || 'Staff'}) - ${startDt.toFormat('MMMM yyyy')} (Cross-Check Report)`]).font = { bold: true, size: 13 };
      sheet.addRow([
        `App Punched: ${empPresentCnt}P / ${empHalfCnt}H`,
        `HR Manual: ${hrPresentCnt}P / ${hrHalfCnt}H / ${hrAbsentCnt}A`,
        `Mismatches: ${mismatchCnt}`,
        `Logged Hours: ${(totalMins / 60).toFixed(2)}`
      ]).font = { bold: true };
      sheet.addRow([]);
      const headerRow = sheet.addRow(['Date', 'Day', 'Employee Taken (App)', 'Check In', 'Check Out', 'Hours', 'HR Manual', 'Cross-Check']);
      headerRow.font = { bold: true };
      headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFF5A1F' } };
      headerRow.eachCell(c => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; });
      sheet.columns = [
        { width: 13 }, { width: 8 }, { width: 22 }, { width: 13 }, { width: 13 }, { width: 10 }, { width: 15 }, { width: 14 }
      ];
      rows.forEach(r => sheet.addRow([r.date, r.day, r.empStatus, r.checkIn, r.checkOut, r.hours, r.hrStatus, r.crossCheck]));

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${fileBase}.xlsx"`);
      await workbook.xlsx.write(res);
      res.end();
      return;
    }

    // Company / All Non-HR Workforce Export (Excel or PDF)
    let attendanceFilter = req.user.role === 'hr'
      ? { employee: { role: { notIn: ['admin', 'hr'] } } }
      : {};
    if (month && year) {
        attendanceFilter = {
            ...attendanceFilter,
            date: {
                gte: startDate,
                lte: endDate
            }
        };
    }

    const allAttendance = await prisma.attendance.findMany({
      where: attendanceFilter,
      include: {
        employee: {
          select: { name: true, department: true }
        }
      },
      orderBy: [
        { date: 'asc' },
        { employeeId: 'asc' }
      ]
    });

    const today = nowIst.toISODate();
    let title = month && year ? `Master_Log_${month}_${year}` : `Master_Log_${today}`;

    if (format === 'pdf') {
      const doc = new PDFDocument({ size: 'A4', margin: 32 });
      const chunks = [];
      doc.on('data', c => chunks.push(c));
      doc.on('end', () => {
        const pdfBuffer = Buffer.concat(chunks);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${title}.pdf"`);
        res.send(pdfBuffer);
      });

      doc.rect(0, 0, doc.page.width, 6).fill('#ff5a1f');
      doc.font('Helvetica-Bold').fontSize(16).fillColor('#0f172a').text(`Geonixa Attendance Report (${startDt.toFormat('MMMM yyyy')})`, 32, 24);
      doc.moveDown(1);

      let y = 56;
      const drawMasterHead = (topY) => {
        doc.rect(28, topY, doc.page.width - 56, 20).fill('#0f172a');
        doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#ffffff');
        doc.text('Employee', 34, topY + 6, { width: 95 });
        doc.text('Date', 130, topY + 6, { width: 58 });
        doc.text('App Status', 190, topY + 6, { width: 65 });
        doc.text('Check In', 258, topY + 6, { width: 55 });
        doc.text('Check Out', 316, topY + 6, { width: 55 });
        doc.text('Hours', 374, topY + 6, { width: 38 });
        doc.text('HR Manual', 414, topY + 6, { width: 65 });
        doc.text('Cross-Check', 482, topY + 6, { width: 78 });
      };
      drawMasterHead(y);
      y += 22;

      allAttendance.forEach((a, idx) => {
        if (y > doc.page.height - 45) {
          doc.addPage();
          y = 28;
          drawMasterHead(y);
          y += 22;
        }
        if (idx % 2 === 1) doc.rect(28, y - 2, doc.page.width - 56, 17).fill('#f8fafc');
        const hasPunch = a.checkInLatitude != null;
        const empSt = hasPunch ? a.status : (!a.adminEdited ? a.status : 'Not Punched');
        const hrSt = a.hrStatus || (a.adminEdited && !hasPunch ? a.status : 'Pending');
        const cross = (hasPunch && hrSt !== 'Pending') ? (empSt === hrSt ? 'Match' : 'Mismatch') : (hrSt !== 'Pending' ? 'HR Only' : 'App Only');
        const punchIn = hasPunch && a.checkIn ? DateTime.fromJSDate(a.checkIn).setZone('Asia/Kolkata').toFormat('hh:mm a') : '--';
        const punchOut = hasPunch && a.checkOut ? DateTime.fromJSDate(a.checkOut).setZone('Asia/Kolkata').toFormat('hh:mm a') : '--';
        const hours = (hasPunch && a.checkIn && a.checkOut) ? DateTime.fromJSDate(a.checkOut).diff(DateTime.fromJSDate(a.checkIn), 'hours').hours.toFixed(2) : '0.00';

        doc.font('Helvetica').fontSize(7.5).fillColor('#1e293b');
        doc.text(a.employee?.name || 'Unknown', 34, y + 2, { width: 95 });
        doc.text(a.date, 130, y + 2, { width: 58 });
        doc.text(empSt, 190, y + 2, { width: 65 });
        doc.text(punchIn, 258, y + 2, { width: 55 });
        doc.text(punchOut, 316, y + 2, { width: 55 });
        doc.text(hours, 374, y + 2, { width: 38 });
        doc.text(hrSt, 414, y + 2, { width: 65 });
        doc.text(cross, 482, y + 2, { width: 78 });
        y += 17;
      });
      doc.end();
      return;
    }
    
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Attendance');

    worksheet.columns = [
      { header: 'Employee Name', key: 'name', width: 22 },
      { header: 'Department', key: 'department', width: 16 },
      { header: 'Date', key: 'date', width: 13 },
      { header: 'Employee Taken (App)', key: 'empStatus', width: 20 },
      { header: 'Punch In', key: 'punchIn', width: 13 },
      { header: 'Punch Out', key: 'punchOut', width: 13 },
      { header: 'Hours', key: 'hours', width: 10 },
      { header: 'HR Manual', key: 'hrStatus', width: 15 },
      { header: 'Cross-Check', key: 'crossCheck', width: 14 }
    ];
    
    // Style header row
    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFF5A1F' } };
    worksheet.getRow(1).eachCell(c => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; });

    allAttendance.forEach(a => {
      const hasPunch = a.checkInLatitude != null;
      const empSt = hasPunch ? a.status : (!a.adminEdited ? a.status : 'Not Punched');
      const hrSt = a.hrStatus || (a.adminEdited && !hasPunch ? a.status : 'Pending');
      const crossCheck = (hasPunch && hrSt !== 'Pending') ? (empSt === hrSt ? 'Match' : 'Mismatch') : (hrSt !== 'Pending' ? 'HR Only' : 'App Only');
      let punchIn = hasPunch && a.checkIn ? DateTime.fromJSDate(a.checkIn).setZone('Asia/Kolkata').toFormat('hh:mm a') : '--';
      let punchOut = hasPunch && a.checkOut ? DateTime.fromJSDate(a.checkOut).setZone('Asia/Kolkata').toFormat('hh:mm a') : '--';
      let hours = '0.00';
      
      if (hasPunch && a.checkIn && a.checkOut) {
        const diff = DateTime.fromJSDate(a.checkOut).diff(DateTime.fromJSDate(a.checkIn), 'hours');
        hours = diff.hours.toFixed(2);
      }
      
      worksheet.addRow({
        name: a.employee?.name || 'Unknown',
        department: a.employee?.department || 'Unknown',
        date: a.date,
        empStatus: empSt,
        punchIn,
        punchOut,
        hours,
        hrStatus: hrSt,
        crossCheck
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${title}.xlsx"`);
    
    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({ error: error.message });
  }
});

function parseDateRange(req) {
  const { startDate, endDate, period } = req.query;
  const now = DateTime.now().setZone('Asia/Kolkata');
  if (startDate && endDate) return { start: DateTime.fromISO(startDate).startOf('day').toJSDate(), end: DateTime.fromISO(endDate).endOf('day').toJSDate() };
  if (period === 'daily') {
    return { start: now.startOf('day').toJSDate(), end: now.endOf('day').toJSDate() };
  }
  if (period === 'weekly') {
    return { start: now.minus({ days: 6 }).startOf('day').toJSDate(), end: now.endOf('day').toJSDate() };
  }
  if (period === 'monthly') {
    return { start: now.startOf('month').toJSDate(), end: now.endOf('month').toJSDate() };
  }
  return { start: now.minus({ days: 29 }).startOf('day').toJSDate(), end: now.endOf('day').toJSDate() };
}

async function sendCSV(res, filename, headers, rows) {
  let csv = headers.join(',') + '\n';
  rows.forEach(r => {
    const line = headers.map(h => {
      const v = r[h] === undefined || r[h] === null ? '' : String(r[h]).replace(/"/g, '""');
      return `"${v}"`;
    }).join(',');
    csv += line + '\n';
  });
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  if (filename.toLowerCase().endsWith('.xls')) {
    res.type('application/vnd.ms-excel');
  } else {
    res.type('text/csv');
  }
  res.send(csv);
}

async function sendCSVStream(res, filename, headers, modelName, whereClause, orderBy, mapDoc, batchSize = 500) {
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  if (filename.toLowerCase().endsWith('.xls')) {
    res.type('application/vnd.ms-excel');
  } else {
    res.type('text/csv');
  }
  res.write(headers.join(',') + '\n');

  let skip = 0;
  while (true) {
    const docs = await prisma[modelName].findMany({
      where: whereClause,
      orderBy,
      take: batchSize,
      skip
    });
    if (!docs.length) break;
    for (const d of docs) {
      const rowObj = mapDoc(d);
      const line = headers.map(h => {
        const v = rowObj[h] === undefined || rowObj[h] === null ? '' : String(rowObj[h]).replace(/"/g, '""');
        return `"${v}"`;
      }).join(',');
      if (!res.write(line + '\n')) {
        await new Promise(r => res.once('drain', r));
      }
    }
    skip += batchSize;
    if (docs.length < batchSize) break;
  }
  res.end();
}

async function sendPDF(res, title, headers, rows) {
  const doc = new PDFDocument({ size: 'A4', margin: 30 });
  const chunks = [];
  doc.on('data', (c) => chunks.push(c));
  doc.on('end', () => {
    const result = Buffer.concat(chunks);
    res.setHeader('Content-Disposition', `attachment; filename="${title}.pdf"`);
    res.type('application/pdf');
    res.send(result);
  });
  doc.fontSize(16).text(title, { align: 'center' });
  doc.moveDown(0.5);
  doc.fontSize(10);
  const tableTop = doc.y;
  const colWidth = (doc.page.width - doc.page.margins.left - doc.page.margins.right) / Math.max(1, headers.length);
  // header
  headers.forEach((h, i) => {
    doc.text(h, doc.page.margins.left + i * colWidth, tableTop, { width: colWidth, continued: i !== headers.length - 1 });
  });
  doc.moveDown(0.5);
  rows.forEach(r => {
    headers.forEach((h, i) => {
      const text = r[h] === undefined || r[h] === null ? '' : String(r[h]);
      doc.text(text, doc.page.margins.left + i * colWidth, doc.y, { width: colWidth, continued: i !== headers.length - 1 });
    });
    doc.moveDown(0.2);
  });
  doc.end();
}

router.get('/leads', authenticate, authorize(['admin', 'hr']), async (req, res) => {
  try {
    const { start, end } = parseDateRange(req);
    const format = req.query.format || 'json';
    const limit = Math.min(Number(req.query.limit) || 100, 1000);
    const skip = req.query.startAfterId ? Number(req.query.startAfterId) : 0; // Simplified pagination
    const fieldsParam = req.query.fields;
    const fields = fieldsParam ? fieldsParam.split(',').map(f => f.trim()).filter(Boolean) : ['id','fullName','mobile','email','status','assignedTo','createdAt'];

    const whereClause = {
      createdAt: {
        gte: start,
        lte: end
      }
    };

    const docs = await prisma.lead.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
      skip
    });

    const hasMore = docs.length > limit;
    const pageDocs = docs.slice(0, limit);

    const rows = pageDocs.map(data => {
      const base = { id: data.id, fullName: data.fullName || data.name || '', mobile: data.mobileNumber || data.mobile || '', email: data.email || '', status: data.leadStatus || data.status || '', assignedTo: data.assignedTo || '' , createdAt: data.createdAt ? data.createdAt.toISOString() : '' };
      const out = {};
      fields.forEach(f => out[f] = base[f] !== undefined ? base[f] : data[f]);
      return out;
    });

    const nextSkip = hasMore ? skip + limit : null;

    if (format === 'csv' || format === 'excel') {
      const fname = `leads_${start.toISOString().split('T')[0]}_${end.toISOString().split('T')[0]}.csv`;
      if (req.query.stream === 'true' || req.query.stream === '1') {
        const mapDoc = (data) => {
          const base = { id: data.id, fullName: data.fullName || data.name || '', mobile: data.mobileNumber || data.mobile || '', email: data.email || '', status: data.leadStatus || data.status || '', assignedTo: data.assignedTo || '' , createdAt: data.createdAt ? data.createdAt.toISOString() : '' };
          const out = {};
          fields.forEach(f => out[f] = base[f] !== undefined ? base[f] : data[f]);
          return out;
        };
        return sendCSVStream(res, fname, fields, 'lead', whereClause, { createdAt: 'desc' }, mapDoc);
      }
      return sendCSV(res, fname, fields, rows);
    }
    if (format === 'pdf') return sendPDF(res, `Lead Report ${start.toISOString().split('T')[0]} to ${end.toISOString().split('T')[0]}`, fields, rows);
    res.json({ rows, hasMore, nextPageToken: nextSkip });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/calls', authenticate, authorize(['admin', 'hr']), async (req, res) => {
  try {
    const { start, end } = parseDateRange(req);
    const format = req.query.format || 'json';
    const limit = Math.min(Number(req.query.limit) || 100, 1000);
    const skip = req.query.startAfterId ? Number(req.query.startAfterId) : 0;
    const fieldsParam = req.query.fields;
    const fields = fieldsParam ? fieldsParam.split(',').map(f=>f.trim()).filter(Boolean) : ['id','leadId','employeeId','status','notes','createdAt'];

    const whereClause = {
      createdAt: {
        gte: start,
        lte: end
      }
    };

    const docs = await prisma.callLog.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
      skip
    });

    const hasMore = docs.length > limit;
    const pageDocs = docs.slice(0, limit);
    const rows = pageDocs.map(data => {
      const base = { id: data.id || '', leadId: data.leadId || '', employeeId: data.employeeId || '', status: data.callStatus || '', notes: data.notes || '', createdAt: data.createdAt ? data.createdAt.toISOString() : '' };
      const out = {};
      fields.forEach(f => out[f] = base[f] !== undefined ? base[f] : data[f]);
      return out;
    });
    const nextSkip = hasMore ? skip + limit : null;
    
    if (format === 'csv' || format === 'excel') {
      const fname = `calls_${start.toISOString().split('T')[0]}_${end.toISOString().split('T')[0]}.csv`;
      if (req.query.stream === 'true' || req.query.stream === '1') {
        const mapDoc = (data) => {
          const base = { id: data.id || '', leadId: data.leadId || '', employeeId: data.employeeId || '', status: data.callStatus || '', notes: data.notes || '', createdAt: data.createdAt ? data.createdAt.toISOString() : '' };
          const out = {};
          fields.forEach(f => out[f] = base[f] !== undefined ? base[f] : data[f]);
          return out;
        };
        return sendCSVStream(res, fname, fields, 'callLog', whereClause, { createdAt: 'desc' }, mapDoc);
      }
      return sendCSV(res, fname, fields, rows);
    }
    if (format === 'pdf') return sendPDF(res, `Call Report ${start.toISOString().split('T')[0]} to ${end.toISOString().split('T')[0]}`, fields, rows);
    res.json({ rows, hasMore, nextPageToken: nextSkip });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/followups', authenticate, authorize(['admin', 'hr']), async (req, res) => {
  try {
    const { start, end } = parseDateRange(req);
    const format = req.query.format || 'json';
    const limit = Math.min(Number(req.query.limit) || 100, 1000);
    const skip = req.query.startAfterId ? Number(req.query.startAfterId) : 0;
    const fieldsParam = req.query.fields;
    const fields = fieldsParam ? fieldsParam.split(',').map(f=>f.trim()).filter(Boolean) : ['id','leadId','assigned','date','time','status','createdAt'];

    const whereClause = {
      createdAt: {
        gte: start,
        lte: end
      }
    };

    const docs = await prisma.followup.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
      skip
    });

    const hasMore = docs.length > limit;
    const pageDocs = docs.slice(0, limit);
    const rows = pageDocs.map(data => {
      const base = { id: data.id || '', leadId: data.leadId || '', assigned: data.assignedEmployeeName || data.assignedEmployeeId || '', date: data.followupDate || '', time: data.followupTime || '', status: data.status || '', createdAt: data.createdAt ? data.createdAt.toISOString() : '' };
      const out = {};
      fields.forEach(f => out[f] = base[f] !== undefined ? base[f] : data[f]);
      return out;
    });
    
    const nextSkip = hasMore ? skip + limit : null;
    if (format === 'csv' || format === 'excel') {
      const fname = `followups_${start.toISOString().split('T')[0]}_${end.toISOString().split('T')[0]}.csv`;
      if (req.query.stream === 'true' || req.query.stream === '1') {
        const mapDoc = (data) => {
          const base = { id: data.id || '', leadId: data.leadId || '', assigned: data.assignedEmployeeName || data.assignedEmployeeId || '', date: data.followupDate || '', time: data.followupTime || '', status: data.status || '', createdAt: data.createdAt ? data.createdAt.toISOString() : '' };
          const out = {};
          fields.forEach(f => out[f] = base[f] !== undefined ? base[f] : data[f]);
          return out;
        };
        return sendCSVStream(res, fname, fields, 'followup', whereClause, { createdAt: 'desc' }, mapDoc);
      }
      return sendCSV(res, fname, fields, rows);
    }
    if (format === 'pdf') return sendPDF(res, `Follow-ups ${start.toISOString().split('T')[0]} to ${end.toISOString().split('T')[0]}`, fields, rows);
    res.json({ rows, hasMore, nextPageToken: nextSkip });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/employees-report', authenticate, authorize(['admin', 'hr']), async (req, res) => {
  try {
    const { start, end } = parseDateRange(req);
    const format = req.query.format || 'json';
    const limit = Math.min(Number(req.query.limit) || 100, 1000);
    const skip = req.query.startAfterId ? Number(req.query.startAfterId) : 0;
    const fieldsParam = req.query.fields;
    const fields = fieldsParam ? fieldsParam.split(',').map(f=>f.trim()).filter(Boolean) : ['id','name','email','department','leads','calls','followups','revenue'];

    const pageDocs = await prisma.employee.findMany({
      orderBy: { name: 'asc' },
      take: limit + 1,
      skip
    });
    const hasMore = pageDocs.length > limit;
    if (hasMore) pageDocs.pop();

    const rows = [];
    for (const emp of pageDocs) {
      const leadsCount = await prisma.lead.count({ where: { assignedTo: emp.id, createdAt: { gte: start, lte: end } } });
      const callsCount = await prisma.callLog.count({ where: { employeeId: emp.id, createdAt: { gte: start, lte: end } } });
      const followupsCount = await prisma.followup.count({ where: { assignedEmployeeId: emp.id, createdAt: { gte: start, lte: end } } });
      const payments = await prisma.payment.findMany({ where: { createdBy: emp.id, status: 'paid', createdAt: { gte: start, lte: end } } });
      
      let revenue = 0;
      payments.forEach(p => revenue += Number(p.approvedAmount || p.amount || 0));

      const base = { id: emp.id, name: emp.name || '', email: emp.email || '', department: emp.department || '', leads: leadsCount, calls: callsCount, followups: followupsCount, revenue };
      const out = {};
      fields.forEach(f => out[f] = base[f] !== undefined ? base[f] : emp[f]);
      rows.push(out);
    }
    const nextSkip = hasMore ? skip + limit : null;
    if (format === 'csv' || format === 'excel') return sendCSV(res, `employees_${start.toISOString().split('T')[0]}_${end.toISOString().split('T')[0]}.csv`, fields, rows);
    if (format === 'pdf') return sendPDF(res, `Employee Report ${start.toISOString().split('T')[0]} to ${end.toISOString().split('T')[0]}`, fields, rows);
    res.json({ rows, hasMore, nextPageToken: nextSkip });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/revenue', authenticate, authorize(['admin', 'hr']), async (req, res) => {
  try {
    const { start, end } = parseDateRange(req);
    const format = req.query.format || 'json';
    const limit = Math.min(Number(req.query.limit) || 100, 1000);
    const skip = req.query.startAfterId ? Number(req.query.startAfterId) : 0;
    const fieldsParam = req.query.fields;
    const fields = fieldsParam ? fieldsParam.split(',').map(f=>f.trim()).filter(Boolean) : ['id','paymentId','createdBy','amount','createdAt'];

    const whereClause = { status: 'paid', createdAt: { gte: start, lte: end } };
    const pageDocs = await prisma.payment.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
      skip
    });

    const hasMore = pageDocs.length > limit;
    if (hasMore) pageDocs.pop();

    const rows = pageDocs.map(d => ({ id: d.id, amount: d.approvedAmount || d.amount || 0, paymentId: d.paymentId || '', createdAt: d.createdAt ? d.createdAt.toISOString() : '', createdBy: d.createdBy || '' }));
    const nextSkip = hasMore ? skip + limit : null;
    
    if (format === 'csv' || format === 'excel') {
      const fname = `revenue_${start.toISOString().split('T')[0]}_${end.toISOString().split('T')[0]}.csv`;
      if (req.query.stream === 'true' || req.query.stream === '1') {
        const mapDoc = (d) => ({ id: d.id, amount: d.approvedAmount || d.amount || 0, paymentId: d.paymentId || '', createdAt: d.createdAt ? d.createdAt.toISOString() : '', createdBy: d.createdBy || '' });
        return sendCSVStream(res, fname, fields, 'payment', whereClause, { createdAt: 'desc' }, mapDoc);
      }
      return sendCSV(res, fname, fields, rows);
    }
    if (format === 'pdf') return sendPDF(res, `Revenue Report ${start.toISOString().split('T')[0]} to ${end.toISOString().split('T')[0]}`, fields, rows);
    res.json({ rows, total: rows.reduce((s,r)=>s+Number(r.amount||0),0), hasMore, nextPageToken: nextSkip });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/payments', authenticate, authorize(['admin', 'hr']), async (req, res) => {
  try {
    const { start, end } = parseDateRange(req);
    const format = req.query.format || 'json';
    const limit = Math.min(Number(req.query.limit) || 100, 1000);
    const skip = req.query.startAfterId ? Number(req.query.startAfterId) : 0;
    const fieldsParam = req.query.fields;
    const fields = fieldsParam ? fieldsParam.split(',').map(f=>f.trim()).filter(Boolean) : ['id','paymentId','createdBy','amount','createdAt','status'];

    const whereClause = { status: 'paid', createdAt: { gte: start, lte: end } };
    const pageDocs = await prisma.payment.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
      skip
    });

    const hasMore = pageDocs.length > limit;
    if (hasMore) pageDocs.pop();

    const rows = pageDocs.map(d => ({ id: d.id, paymentId: d.paymentId || '', createdBy: d.createdBy || '', amount: d.approvedAmount || d.amount || 0, createdAt: d.createdAt ? d.createdAt.toISOString() : '', status: d.status || '' }));
    const nextSkip = hasMore ? skip + limit : null;
    
    if (format === 'csv' || format === 'excel') {
      const fname = `payments_${start.toISOString().split('T')[0]}_${end.toISOString().split('T')[0]}.${format === 'excel' ? 'xls' : 'csv'}`;
      if (req.query.stream === 'true' || req.query.stream === '1') {
        const mapDoc = (d) => ({ id: d.id, paymentId: d.paymentId || '', createdBy: d.createdBy || '', amount: d.approvedAmount || d.amount || 0, createdAt: d.createdAt ? d.createdAt.toISOString() : '', status: d.status || '' });
        return sendCSVStream(res, fname, fields, 'payment', whereClause, { createdAt: 'desc' }, mapDoc);
      }
      return sendCSV(res, fname, fields, rows);
    }
    if (format === 'pdf') return sendPDF(res, `Payment Report ${start.toISOString().split('T')[0]} to ${end.toISOString().split('T')[0]}`, fields, rows);
    res.json({ rows, total: rows.reduce((s,r)=>s+Number(r.amount||0),0), hasMore, nextPageToken: nextSkip });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/admissions', authenticate, authorize(['admin', 'hr']), async (req, res) => {
  try {
    const { start, end } = parseDateRange(req);
    const format = req.query.format || 'json';
    const limit = Math.min(Number(req.query.limit) || 100, 1000);
    const skip = req.query.startAfterId ? Number(req.query.startAfterId) : 0;
    const fieldsParam = req.query.fields;
    const fields = fieldsParam ? fieldsParam.split(',').map(f=>f.trim()).filter(Boolean) : ['id','name','status','assignedTo','createdAt'];

    const whereClause = { leadStatus: { in: ['Registered','Converted'] }, createdAt: { gte: start, lte: end } };
    const pageDocs = await prisma.lead.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
      skip
    });

    const hasMore = pageDocs.length > limit;
    if (hasMore) pageDocs.pop();

    const rows = pageDocs.map(d => ({ id: d.id, name: d.fullName || '', status: d.leadStatus || '', createdAt: d.createdAt ? d.createdAt.toISOString() : '', assignedTo: d.assignedTo || '' }));
    const nextSkip = hasMore ? skip + limit : null;
    
    if (format === 'csv' || format === 'excel') {
      const fname = `admissions_${start.toISOString().split('T')[0]}_${end.toISOString().split('T')[0]}.csv`;
      if (req.query.stream === 'true' || req.query.stream === '1') {
        const mapDoc = (d) => ({ id: d.id, name: d.fullName || '', status: d.leadStatus || '', createdAt: d.createdAt ? d.createdAt.toISOString() : '', assignedTo: d.assignedTo || '' });
        return sendCSVStream(res, fname, fields, 'lead', whereClause, { createdAt: 'desc' }, mapDoc);
      }
      return sendCSV(res, fname, fields, rows);
    }
    if (format === 'pdf') return sendPDF(res, `Admissions Report ${start.toISOString().split('T')[0]} to ${end.toISOString().split('T')[0]}`, fields, rows);
    res.json({ rows, hasMore, nextPageToken: nextSkip });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/recent-activity', authenticate, authorize(['admin', 'hr']), async (req, res) => {
  try {
    const attendanceRecords = await prisma.attendance.findMany({
      orderBy: { checkIn: 'desc' },
      take: 10
    });
    
    const activities = await Promise.all(attendanceRecords.map(async (data) => {
      const emp = await prisma.employee.findUnique({ where: { id: data.employeeId } });
      const empName = emp ? emp.name : 'Unknown';

      return {
        name: empName,
        action: data.status,
        time: data.checkIn,
        type: 'Attendance'
      };
    }));

    res.json(activities);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/dashboard-full', authenticate, authorize(['admin', 'hr']), async (req, res) => {
  const { month, year } = req.query;
  const today = DateTime.now().setZone('Asia/Kolkata').toISODate();
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const endDate = DateTime.fromISO(startDate).plus({ months: 1 }).minus({ days: 1 }).toISODate();

  try {
    const isHrViewer = req.user.role === 'hr';
    // HR manages all non-HR employees; Admin manages all employees + HR
    const workforce = await prisma.employee.findMany({ where: getWorkforceWhere(req.user.role) });
    const workforceIds = new Set(workforce.map(e => e.id));
    const workforceIdList = Array.from(workforceIds);
    const allEmployees = await prisma.employee.findMany({ orderBy: { name: 'asc' } });
    const starPerformersRaw = await prisma.employee.findMany({
      where: { starPerformer: { not: 'none' } },
      select: {
        id: true,
        name: true,
        department: true,
        avatar: true,
        starPerformer: true,
        receivedReactions: {
          include: {
            sender: { select: { name: true } }
          }
        }
      }
    });
    const starPerformers = starPerformersRaw.map(sp => ({
      id: sp.id,
      name: sp.name,
      department: sp.department,
      avatar: sp.avatar,
      starPerformer: sp.starPerformer,
      reactions: sp.receivedReactions || []
    }));

    const [
      attendanceRecords,
      monthlyAttendance,
      recentLeaves,
      recentProblems,
      pendingLeavesRaw,
      pendingApprovalsRaw,
      pendingResignationsCount,
      openProblemsCount,
      personalLeaves,
      personalSalaries
    ] = await Promise.all([
      prisma.attendance.findMany({ where: { date: today } }),
      prisma.attendance.findMany({ where: { date: { gte: startDate, lte: endDate } } }),
      prisma.leave.findMany({
        where: isHrViewer ? { employeeId: { in: workforceIdList } } : {},
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { employee: { select: { name: true } } }
      }),
      prisma.problem.findMany({
        where: isHrViewer ? { employeeId: { in: workforceIdList } } : {},
        orderBy: { createdAt: 'desc' },
        take: 10
      }),
      prisma.leave.findMany({
        where: isHrViewer
          ? { status: 'Pending', employeeId: { in: workforceIdList } }
          : { status: 'Pending' },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { employee: { select: { name: true, department: true } } }
      }),
      prisma.approval.findMany({
        where: isHrViewer
          ? { status: 'pending', requestedByRole: { notIn: ['admin', 'hr'] } }
          : { status: 'pending' },
        orderBy: { createdAt: 'desc' },
        take: 10
      }),
      prisma.resignation.count({
        where: isHrViewer
          ? { status: 'Pending', employeeId: { in: workforceIdList } }
          : { status: 'Pending' }
      }),
      prisma.problem.count({
        where: isHrViewer
          ? { status: 'Pending', employeeId: { in: workforceIdList } }
          : { status: 'Pending' }
      }),
      prisma.leave.findMany({ where: { employeeId: req.user.id }, orderBy: { createdAt: 'desc' } }),
      prisma.salary.findMany({ where: { employeeId: req.user.id, status: 'Released' }, orderBy: { month: 'desc' }, take: 3 })
    ]);

    // 1. Dashboard Stats (workforce filtered so HR attendance only goes to Admin)
    let presentTodayList = [];
    let halfDaysTodayList = [];
    const attendedEmpIds = new Set();
    const todayStatusByEmp = new Map();
    attendanceRecords.forEach(data => {
      if (!workforceIds.has(data.employeeId)) return;
      const empName = workforce.find(e => e.id === data.employeeId)?.name || 'Unknown';
      if (data.status === 'Present') {
        presentTodayList.push({ id: data.employeeId, name: empName });
        attendedEmpIds.add(data.employeeId);
        todayStatusByEmp.set(data.employeeId, 'Present');
      } else if (data.status === 'Half Day' || data.status === 'Late') {
        halfDaysTodayList.push({ id: data.employeeId, name: empName, status: data.status });
        attendedEmpIds.add(data.employeeId);
        todayStatusByEmp.set(data.employeeId, 'Half Day');
      }
    });
    let absentTodayList = workforce.filter(emp => !attendedEmpIds.has(emp.id)).map(emp => ({ id: emp.id, name: emp.name }));
    const leavesTodayRecords = await prisma.leave.findMany({
      where: { status: 'Approved', fromDate: { lte: new Date(`${today}T23:59:59Z`) }, toDate: { gte: new Date(`${today}T00:00:00Z`) } },
      include: { employee: true }
    });
    const leavesTodayList = leavesTodayRecords
      .filter(l => workforceIds.has(l.employeeId))
      .map(l => ({ id: l.employeeId, name: l.employee?.name || 'Unknown', type: l.type }));
    
    const dashboardStats = {
      totalEmployees: workforce.length, presentToday: presentTodayList.length, halfDaysToday: halfDaysTodayList.length,
      absentToday: absentTodayList.length, leavesToday: leavesTodayList.length,
      presentTodayList, halfDaysTodayList, absentTodayList, leavesTodayList
    };

    // Department Breakdown for HR Command Center
    const deptMap = new Map();
    workforce.forEach(emp => {
      const dept = emp.department || 'General';
      if (!deptMap.has(dept)) {
        deptMap.set(dept, { department: dept, total: 0, presentToday: 0, halfDaysToday: 0, absentToday: 0 });
      }
      const entry = deptMap.get(dept);
      entry.total += 1;
      const st = todayStatusByEmp.get(emp.id);
      if (st === 'Present') entry.presentToday += 1;
      else if (st === 'Half Day') entry.halfDaysToday += 1;
      else entry.absentToday += 1;
    });
    const departmentBreakdown = Array.from(deptMap.values()).sort((a, b) => b.total - a.total);

    // 2. Analytics Monthly
    const analytics = { Present: 0, 'Half Day': 0, Absent: 0 };
    monthlyAttendance.forEach(doc => {
      if (!workforceIds.has(doc.employeeId)) return;
      if (analytics[doc.status] !== undefined) analytics[doc.status]++;
    });

    // 3. Recent Activity
    const activities = [
      ...recentLeaves.map(l => ({ type: 'leave', action: 'Applied for leave', name: l.employee?.name || 'Unknown', time: l.createdAt })),
      ...recentProblems.map(p => {
        const empName = allEmployees.find(e => e.id === p.employeeId)?.name || 'Unknown';
        return { type: 'problem', action: 'Reported a problem', name: empName, time: p.createdAt };
      })
    ].sort((a, b) => new Date(b.time) - new Date(a.time)).slice(0, 10);

    // 4. Formatted Employees (for allEmployees drop down)
    const formattedEmployees = allEmployees.map(emp => ({
      id: emp.id, name: emp.name, email: emp.email, role: emp.role, department: emp.department,
      avatar: emp.avatar || '', empId: emp.empId || '', designation: emp.designation || ''
    }));

    // 5. Personal Employee Stats (for HR unified Employee + Admin experience)
    const myTodayAtt = attendanceRecords.find(a => a.employeeId === req.user.id) || null;
    const myMonthlyAtt = monthlyAttendance.filter(a => a.employeeId === req.user.id);
    const myPresent = myMonthlyAtt.filter(a => a.status === 'Present').length;
    const myHalfDay = myMonthlyAtt.filter(a => a.status === 'Half Day' || a.status === 'Late').length;
    const myAbsent = myMonthlyAtt.filter(a => a.status === 'Absent').length;
    const myPersonal = {
      todayRecord: myTodayAtt ? {
        id: myTodayAtt.id,
        date: myTodayAtt.date,
        checkIn: myTodayAtt.checkIn,
        checkOut: myTodayAtt.checkOut,
        status: myTodayAtt.status
      } : null,
      presentDays: myPresent,
      halfDays: myHalfDay,
      absentDays: myAbsent,
      totalWorkingDays: myPresent + (myHalfDay * 0.5),
      approvedLeaves: personalLeaves.filter(l => l.status === 'Approved').length,
      pendingLeaves: personalLeaves.filter(l => l.status === 'Pending').length,
      latestPayslip: personalSalaries[0] ? {
        id: personalSalaries[0].id,
        month: personalSalaries[0].month,
        netSalary: personalSalaries[0].netSalary,
        status: personalSalaries[0].status
      } : null
    };

    const pendingCounts = {
      leaves: pendingLeavesRaw.length,
      approvals: pendingApprovalsRaw.length,
      resignations: pendingResignationsCount,
      problems: openProblemsCount
    };

    const pendingLeavesList = pendingLeavesRaw.slice(0, 6).map(l => ({
      id: l.id,
      employeeId: l.employeeId,
      employeeName: l.employee?.name || 'Unknown',
      department: l.employee?.department || 'General',
      type: l.type,
      fromDate: l.fromDate.toISOString().split('T')[0],
      toDate: l.toDate.toISOString().split('T')[0],
      reason: l.reason || ''
    }));

    const pendingApprovalsList = pendingApprovalsRaw.slice(0, 6).map(a => ({
      id: a.id,
      type: a.type,
      title: a.title,
      requestedByName: a.requestedByName || 'Employee',
      createdAt: a.createdAt
    }));

    res.json({
      dashboardStats,
      analytics,
      recentActivity: activities,
      allEmployees: formattedEmployees,
      starPerformers,
      departmentBreakdown,
      pendingCounts,
      pendingLeavesList,
      pendingApprovalsList,
      myPersonal
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
