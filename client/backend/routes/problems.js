const express = require('express');
const prisma = require('../../prisma/client');
const { authenticate, authorize } = require('../middleware/auth');
const upload = require('../utils/uploadMiddleware');
const { uploadStreamToGCS, generateSignedUrl } = require('../utils/gcs');
const router = express.Router();

router.post('/', authenticate, upload.single('document'), async (req, res) => {
  const { category, title, description, priority = 'Medium' } = req.body;
  try {
    let documentUrl = null;
    let gcsPath = null;
    if (req.file) {
      gcsPath = await uploadStreamToGCS(req.file, 'problem_documents');
      documentUrl = gcsPath;
    }

    const problem = await prisma.problem.create({
      data: {
        employeeId: req.user.id,
        category,
        title,
        description,
        priority,
        status: 'Pending',
        documentUrl,
        comments: []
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
          entityType: 'Problem',
          entityId: problem.id
        }
      });
    }

    // Route HR issues to Admin only; employee issues go to HR + Admin
    try {
      const targetRoles = req.user.role === 'hr' ? ['admin'] : ['admin', 'hr'];
      const recipients = await prisma.employee.findMany({ where: { role: { in: targetRoles } } });
      for (const recipient of recipients) {
        if (recipient.id === req.user.id) continue;
        await prisma.notification.create({
          data: {
            userId: recipient.id,
            title: `${req.user.role === 'hr' ? 'HR ' : ''}New Helpdesk Issue`,
            message: `${req.user.name || 'An employee'} raised a Helpdesk Issue (${title}).`,
            type: 'problem_creation',
            data: { problemId: problem.id }
          }
        });
      }
    } catch (err) {
      console.error('Failed to notify recipients of new problem:', err);
    }

    res.json({ id: problem.id });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/', authenticate, async (req, res) => {
  try {
    const employees = await prisma.employee.findMany();
    const employeesMap = {};
    employees.forEach(emp => {
      employeesMap[emp.id] = emp;
    });

    let whereClause = {};
    if (req.user.role === 'hr') {
      const visibleIds = employees
        .filter(emp => emp.id === req.user.id || (emp.role !== 'admin' && emp.role !== 'hr'))
        .map(emp => emp.id);
      whereClause.employeeId = { in: visibleIds };
    } else if (req.user.role !== 'admin') {
      whereClause.employeeId = req.user.id;
    }

    const problems = await prisma.problem.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' }
    });

    const formatted = await Promise.all(problems.map(async p => {
      const emp = employeesMap[p.employeeId] || {};
      return {
        ...p,
        documentUrl: p.documentUrl ? await generateSignedUrl(p.documentUrl, 60) : null,
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
        employee: { id: emp.id || p.employeeId, role: emp.role || 'employee', name: emp.name || 'Unknown', department: emp.department || 'Unknown', empId: emp.empId || 'UNKN', avatar: emp.avatar ? await generateSignedUrl(emp.avatar, 60 * 24 * 7) : null }
      };
    }));
    res.json(formatted);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/:id/status', authenticate, authorize(['admin', 'hr']), async (req, res) => {
  const { status, resolutionNotes } = req.body;
  try {
    const existingProblem = await prisma.problem.findUnique({ where: { id: req.params.id } });
    if (!existingProblem) {
      return res.status(404).json({ error: 'Issue not found' });
    }
    const owner = await prisma.employee.findUnique({ where: { id: existingProblem.employeeId }, select: { role: true } });
    if ((owner?.role === 'hr' || owner?.role === 'admin' || existingProblem.employeeId === req.user.id) && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'HR issues can only be resolved or rejected by Admin.' });
    }

    const updateData = { status };
    if (resolutionNotes) {
      updateData.resolutionNotes = resolutionNotes;
    }
    const updatedProblem = await prisma.problem.update({
      where: { id: req.params.id },
      data: updateData
    });
    
    // Notify employee about status update
    await prisma.notification.create({
      data: {
        userId: updatedProblem.employeeId,
        title: 'Issue Status Updated',
        message: `Hey there! Your Helpdesk Issue has been updated to ${status} by Geonixa Admin.${resolutionNotes ? ' Notes: ' + resolutionNotes : ''}`,
        type: 'problem_status',
        data: { problemId: updatedProblem.id, status }
      }
    });

    res.json({ message: 'Status updated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/:id/comments', authenticate, async (req, res) => {
  const { text } = req.body;
  if (!text) return res.status(400).json({ error: 'Comment text is required' });
  try {
    const problem = await prisma.problem.findUnique({ where: { id: req.params.id } });
    if (!problem) return res.status(404).json({ error: 'Problem not found' });
    
    const emp = await prisma.employee.findUnique({ where: { id: req.user.id } });
    const empName = emp ? emp.name : 'Unknown';

    const newComment = {
      id: Date.now().toString(),
      text,
      senderId: req.user.id,
      senderName: empName,
      senderRole: req.user.role,
      createdAt: new Date().toISOString()
    };
    
    const currentComments = problem.comments && Array.isArray(problem.comments) ? problem.comments : [];
    currentComments.push(newComment);
    
    await prisma.problem.update({
      where: { id: req.params.id },
      data: { comments: currentComments }
    });

    // Notify the other party respecting HR -> Admin only rule
    if ((req.user.role === 'admin' || req.user.role === 'hr') && problem.employeeId !== req.user.id) {
      await prisma.notification.create({
        data: {
          userId: problem.employeeId,
          title: 'New Reply on Issue',
          message: `Geonixa ${req.user.role === 'hr' ? 'HR' : 'Admin'} replied to your Helpdesk Issue.`,
          type: 'problem_comment',
          data: { problemId: problem.id }
        }
      });
    } else {
      const targetRoles = req.user.role === 'hr' ? ['admin'] : ['admin', 'hr'];
      const recipients = await prisma.employee.findMany({ where: { role: { in: targetRoles } } });
      for (const recipient of recipients) {
        if (recipient.id === req.user.id) continue;
        await prisma.notification.create({
          data: {
            userId: recipient.id,
            title: 'New Reply on Issue',
            message: `${empName} replied to their Helpdesk Issue.`,
            type: 'problem_comment',
            data: { problemId: problem.id }
          }
        });
      }
    }

    res.json({ message: 'Comment added', comment: newComment });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
