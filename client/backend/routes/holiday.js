const express = require('express');
const prisma = require('../../prisma/client');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.post('/', authenticate, authorize(['admin', 'hr']), async (req, res) => {
  const { name, date, type } = req.body;
  try {
    if (!date) {
      return res.status(400).json({ error: 'Date is required' });
    }
    const cleanType = type || 'Custom';
    const cleanName = (name && String(name).trim()) || (cleanType === 'Week Off' ? 'Declared Week Off' : 'Company Holiday');
    const dateIso = String(date).split('T')[0];
    const startOfDay = new Date(`${dateIso}T00:00:00.000Z`);
    const endOfDay = new Date(`${dateIso}T23:59:59.999Z`);

    const existing = await prisma.holiday.findFirst({
      where: {
        date: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
    });

    const savedHoliday = existing
      ? await prisma.holiday.update({
          where: { id: existing.id },
          data: { name: cleanName, date: startOfDay, type: cleanType },
        })
      : await prisma.holiday.create({
          data: {
            name: cleanName,
            date: startOfDay,
            type: cleanType,
          },
        });

    // Notify everyone about the new holiday or week off
    try {
      const employees = await prisma.employee.findMany({ select: { id: true } });
      const formattedDate = startOfDay.toDateString();
      const title = cleanType === 'Week Off' ? 'Week Off Announced' : 'New Holiday Announced';
      const message =
        cleanType === 'Week Off'
          ? `${cleanName} (${formattedDate}) has been marked as a Week Off for all employees.`
          : `Geonixa announced a Holiday: ${cleanName} on ${formattedDate}.`;

      if (employees.length > 0) {
        await prisma.notification.createMany({
          data: employees.map((emp) => ({
            userId: emp.id,
            title,
            message,
            type: 'holiday_announcement',
            data: { holidayId: savedHoliday.id, name: cleanName, date: dateIso, holidayType: cleanType },
          })),
        });
      }
    } catch (e) {
      console.error('Failed to notify about new holiday:', e);
    }

    res.status(201).json({
      id: savedHoliday.id,
      name: savedHoliday.name,
      date: dateIso,
      type: savedHoliday.type,
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

router.get('/', authenticate, async (req, res) => {
  try {
    const records = await prisma.holiday.findMany({
      orderBy: { date: 'asc' },
    });
    const holidays = records.map((h) => ({
      ...h,
      date: h.date.toISOString().split('T')[0],
    }));
    res.json(holidays);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/:id', authenticate, authorize(['admin', 'hr']), async (req, res) => {
  try {
    await prisma.holiday.delete({ where: { id: req.params.id } });
    res.json({ message: 'Holiday deleted' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

module.exports = router;
