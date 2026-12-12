const express = require('express');
const prisma = require('../../prisma/client');
const { authenticate, authorize } = require('../middleware/auth');
const { sendEmail } = require('../utils/email');
const upload = require('../utils/uploadMiddleware');
const { uploadStreamToGCS, generateSignedUrl } = require('../utils/gcs');
const { triggerNotification } = require('../utils/knock');
const router = express.Router();

router.post('/', authenticate, upload.single('document'), async (req, res) => {
  const { type, fromDate, toDate, reason, halfDay } = req.body;
  try {
    let documentUrl = null;
    let gcsPath = null;
    if (req.file) {
      gcsPath = await uploadStreamToGCS(req.file, 'leave_documents');
      documentUrl = gcsPath;
    }

    const newLeave = await prisma.leave.create({
      data: {
        employeeId: req.user.id,
        type,
        fromDate: new Date(fromDate),
        toDate: new Date(toDate),
        reason,
        documentUrl,
        halfDay: halfDay === 'true' || halfDay === true,
        status: 'Pending'
      }
    });

    if (gcsPath) {
      await prisma.fileMetadata.create({
        data: {
          originalName: req.file.originalname,
          mimeType: req.file.mimetype,
          size: req.file.size,
          gcsPath: gcsPath,
          uploadedBy: req.user.id,
          entityType: 'Leave',
          entityId: newLeave.id
        }
      });
    }

    // Notify HR about the new leave request
    try {
      const emp = await prisma.employee.findUnique({ where: { id: req.user.id } });
      const empName = emp ? emp.name : req.user.name || 'Employee';
      const empEmail = emp ? emp.email : req.user.email || '';
      
      // Route HR leaves to Admin only; employee leaves go to HR + Admin
      const targetRoles = req.user.role === 'hr' ? ['admin'] : ['admin', 'hr'];
      const recipientEmail = req.user.role === 'hr'
        ? (process.env.ADMIN_EMAIL || process.env.EMAIL_USER)
        : (process.env.HR_EMAIL || process.env.EMAIL_USER);

      const subject = `${req.user.role === 'hr' ? 'HR ' : ''}Leave Request: ${empName} (${type})`;
      const html = `
        <p>New leave request submitted:</p>
        <ul>
          <li><strong>Employee:</strong> ${empName} (${empEmail || 'N/A'})</li>
          <li><strong>Type:</strong> ${type}</li>
          <li><strong>From:</strong> ${fromDate}</li>
          <li><strong>To:</strong> ${toDate}</li>
          <li><strong>Reason:</strong> ${reason}</li>
        </ul>
      `;
      if (recipientEmail) {
        await sendEmail(recipientEmail, subject, html, [], {
          from: `"${empName} via Geonixa" <${process.env.EMAIL_USER || 'your_email@gmail.com'}>`,
          replyTo: empEmail
        });
      }

      const recipients = await prisma.employee.findMany({ where: { role: { in: targetRoles } } });
      for (const recipient of recipients) {
        if (recipient.id === req.user.id) continue;
        await prisma.notification.create({
          data: {
            userId: recipient.id,
            title: `${req.user.role === 'hr' ? 'HR ' : ''}New Leave Request`,
            message: `${empName} submitted a ${type} request (${fromDate} to ${toDate}).`,
            type: 'leave_request',
            data: { leaveId: newLeave.id, type }
          }
        });
      }
    } catch (e) {
      console.error('Failed sending HR notification for leave apply:', e.message || e);
    }

    res.json({ id: newLeave.id });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/', authenticate, async (req, res) => {
  try {
    let leaves = [];
    if (req.user.role === 'admin' && req.query.scope !== 'mine') {
      leaves = await prisma.leave.findMany({
        include: { employee: true },
        orderBy: { createdAt: 'desc' }
      });
    } else if (req.user.role === 'hr' && req.query.scope !== 'mine') {
      leaves = await prisma.leave.findMany({
        where: {
          OR: [
            { employeeId: req.user.id },
            { employee: { role: { notIn: ['admin', 'hr'] } } }
          ]
        },
        include: { employee: true },
        orderBy: { createdAt: 'desc' }
      });
    } else {
      leaves = await prisma.leave.findMany({
        where: { employeeId: req.user.id },
        include: { employee: true },
        orderBy: { createdAt: 'desc' }
      });
    }

    const formatted = await Promise.all(leaves.map(async l => {
      const emp = l.employee || {};
      return {
        ...l,
        documentUrl: l.documentUrl ? await generateSignedUrl(l.documentUrl, 60) : null,
        fromDate: l.fromDate.toISOString().split('T')[0], // format back for frontend
        toDate: l.toDate.toISOString().split('T')[0],
        employee: { id: emp.id || l.employeeId, role: emp.role || 'employee', name: emp.name || 'Unknown', department: emp.department || 'Unknown', empId: emp.empId || 'UNKN', avatar: emp.avatar ? await generateSignedUrl(emp.avatar, 60 * 24 * 7) : null }
      };
    }));
    res.json(formatted);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/:id/status', authenticate, authorize(['admin', 'hr']), async (req, res) => {
  const { status, adminComment } = req.body;
  try {
    const existingLeave = await prisma.leave.findUnique({
      where: { id: req.params.id },
      include: { employee: { select: { role: true } } }
    });
    if (!existingLeave) {
      return res.status(404).json({ error: 'Leave request not found' });
    }
    if ((existingLeave.employee?.role === 'hr' || existingLeave.employee?.role === 'admin' || existingLeave.employeeId === req.user.id) && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'HR leave requests can only be approved or rejected by Admin.' });
    }

    const updateData = { status };
    if (adminComment) {
      updateData.adminComment = adminComment;
    }
    const leave = await prisma.leave.update({
      where: { id: req.params.id },
      data: updateData
    });

    // Trigger in-app Notification for the employee (Prisma middleware automatically sends this to Knock)
    await prisma.notification.create({
      data: {
        userId: leave.employeeId,
        title: 'Leave Request Update',
        message: `Hey there! Geonixa Admin has ${status.toLowerCase()} your ${leave.type} leave request.${adminComment ? ' Comment: ' + adminComment : ''}`,
        type: 'leave_status',
        data: { leaveId: leave.id, status }
      }
    });

    res.json({ message: 'Status updated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
