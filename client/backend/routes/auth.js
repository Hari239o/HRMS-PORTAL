const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../../prisma/client');
const { authenticate } = require('../middleware/auth');
const { generateSignedUrl } = require('../utils/gcs');
const router = express.Router();

const hasMultiDeviceAccess = (role) => {
  return role === 'admin' || role === 'hr' || role === 'manager' || role.endsWith('_manager');
};

const requiresDeviceLock = (role) => {
  return !hasMultiDeviceAccess(role);
};

router.post('/register', async (req, res) => {
  const { name, email, password, department, avatar, role: requestedRole } = req.body;
  try {
    const existing = await prisma.employee.findUnique({ where: { email } });
    if (existing) return res.status(400).json({ error: 'Email already exists' });

    const allEmployeesCount = await prisma.employee.count();
    const availableRoles = ['admin', 'manager', 'employee', 'student'];
    let role = availableRoles.includes(requestedRole) ? requestedRole : (allEmployeesCount === 0 ? 'admin' : 'employee');
    if (role === 'admin' && allEmployeesCount > 0) {
      role = 'employee';
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const defaultWeekOff = 'Sunday';
    
    const { sendEmail } = require('../utils/email');
    const newEmployee = await prisma.employee.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role,
        department: department || (role === 'student' ? 'Students' : 'HR'),
        avatar: avatar || '',
        weekOff: defaultWeekOff
      }
    });

    if (role === 'student') {
      await prisma.student.create({
        data: {
          id: newEmployee.id,
          full_name: name,
          email,
          program: '',
          enrollment_id: '',
        }
      });
    }

    // Send Welcome Onboarding Email
    const emailHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          @media only screen and (max-width: 600px) {
            .email-container { width: 100% !important; border-radius: 0 !important; }
            .content-padding { padding: 20px !important; }
            .stack-table, .stack-table tr, .stack-table td { display: block !important; width: 100% !important; }
            .stack-table td { padding-bottom: 5px !important; }
          }
        </style>
      </head>
      <body style="margin: 0; padding: 0; background-color: #f4f6f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol';">
        <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #f4f6f9; padding: 20px 0;">
          <tr>
            <td align="center">
              <table class="email-container" width="600" border="0" cellspacing="0" cellpadding="0" style="background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05); margin: 0 auto; border: 1px solid #e5e7eb;">
                <tr>
                  <td style="background: linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%); padding: 30px 20px; text-align: center; border-bottom: 3px solid #f59e0b;">
                    <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase;">GEONIXA ENTERPRISE</h1>
                    <p style="color: #bfdbfe; margin: 8px 0 0 0; font-size: 13px; font-weight: 500; letter-spacing: 1px; text-transform: uppercase;">Workforce Portal Activation</p>
                  </td>
                </tr>
                <tr>
                  <td class="content-padding" style="padding: 40px;">
                    <p style="color: #1f2937; font-size: 16px; margin: 0 0 15px 0;">Dear <strong>${name}</strong>,</p>
                    <p style="color: #4b5563; font-size: 15px; line-height: 1.6; margin: 0 0 25px 0;">
                      Welcome to the Geonixa Enterprise workforce team! This communication confirms that your workforce account has been successfully initialized. You are now authorized to access the corporate systems.
                    </p>
                    
                    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #2563eb; border-radius: 6px; padding: 20px; margin-bottom: 30px;">
                      <h3 style="margin: 0 0 15px 0; color: #111827; font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">System Access Coordinates</h3>
                      <table class="stack-table" width="100%" border="0" cellspacing="0" cellpadding="0">
                        <tr>
                          <td style="padding: 6px 0; color: #6b7280; font-size: 14px; width: 140px;">Username/Email:</td>
                          <td style="padding: 6px 0; color: #111827; font-size: 14px; font-weight: 600; font-family: monospace;">${email}</td>
                        </tr>
                        <tr>
                          <td style="padding: 6px 0; color: #6b7280; font-size: 14px;">Department:</td>
                          <td style="padding: 6px 0; color: #111827; font-size: 14px; font-weight: 600;">${department}</td>
                        </tr>
                      </table>
                    </div>

                    <h3 style="color: #111827; font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; margin: 0 0 15px 0; border-bottom: 1px solid #e5e7eb; padding-bottom: 8px;">Operational Parameters</h3>
                    <table class="stack-table" width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-bottom: 25px;">
                      <tr>
                        <td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #6b7280; font-size: 14px; width: 180px;">Official Standard Hours:</td>
                        <td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #111827; font-size: 14px; font-weight: 500;">11:00 AM – 08:00 PM (IST)</td>
                      </tr>
                    </table>

                    <p style="color: #4b5563; font-size: 14px; line-height: 1.6; margin: 0 0 30px 0;">
                      You are requested to access the Geonixa EMS portal to complete your biometrics registration, review pending compliance documents, and initiate standard daily attendance logs.
                    </p>
                    
                    <div style="border-top: 1px solid #e5e7eb; padding-top: 25px;">
                      <p style="color: #111827; margin: 0 0 5px 0; font-size: 14px; font-weight: 600;">Warm regards,</p>
                      <p style="color: #4b5563; margin: 0; font-size: 14px; line-height: 1.4;">
                        Human Resources Division<br>
                        <strong style="color: #1e3a8a;">Geonixa Enterprise</strong>
                      </p>
                    </div>
                  </td>
                </tr>
                <tr>
                  <td style="background-color: #f9fafb; padding: 20px 30px; text-align: center; border-top: 1px solid #e5e7eb;">
                    <p style="color: #9ca3af; font-size: 11px; margin: 0 0 10px 0; line-height: 1.5;">
                      CONFIDENTIALITY NOTICE: This email and any attachments are confidential and intended solely for the use of the individual to whom they are addressed. Unauthorized review, use, or distribution is prohibited.
                    </p>
                    <p style="color: #d1d5db; font-size: 11px; margin: 0;">&copy; ${new Date().getFullYear()} Geonixa Inc. All Rights Reserved.</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;
    await sendEmail(email, 'Welcome to Geonixa Workforce Network - Account Activated', emailHtml);

    res.status(201).json({ 
      message: 'User registered', 
      user: { id: newEmployee.id, name: newEmployee.name, role: newEmployee.role, department: newEmployee.department, email: newEmployee.email, avatar: avatar || '' },
      token: jwt.sign({ id: newEmployee.id, role, name }, process.env.JWT_SECRET, { expiresIn: '365d' })
    });
  } catch (error) {
    console.error('Registration error:', error.message);
    res.status(400).json({ error: error.message });
  }
});

router.post('/login', async (req, res) => {
  let { email, password, deviceId } = req.body;
  console.log('Login attempt:', { email, deviceId, passwordLength: password?.length });
  try {
    email = email.trim().toLowerCase();
    const isEmail = email.includes('@');
    let employee;
    if (isEmail) {
      employee = await prisma.employee.findFirst({ 
        where: { email: { equals: email, mode: 'insensitive' } } 
      });
    } else {
      employee = await prisma.employee.findFirst({ 
        where: { empId: { equals: email, mode: 'insensitive' } } 
      });
    }
    
    if (!employee) {
       console.log('No employee found for email:', email);
       return res.status(400).json({ error: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, employee.password);
    if (!isMatch) {
       console.log('Password mismatch for user:', email);
       return res.status(400).json({ error: 'Invalid credentials' });
    }

    const enforceDeviceLock = requiresDeviceLock(employee.role);

    if (enforceDeviceLock) {
      if (!deviceId) {
        return res.status(400).json({ error: 'Device identifier required for secure login.' });
      }

      if (!employee.deviceId) {
        await prisma.employee.update({
          where: { id: employee.id },
          data: { deviceId }
        });
        employee.deviceId = deviceId;
      } else if (employee.deviceId !== deviceId) {
        return res.status(403).json({ error: 'This account is linked to another registered device. Contact HR or Admin to reset device pairing.' });
      }
    }

    const token = jwt.sign(
      { id: employee.id, role: employee.role, name: employee.name, deviceId: employee.deviceId },
      process.env.JWT_SECRET,
      { expiresIn: '365d' }
    );

    const avatar = employee.avatar ? await generateSignedUrl(employee.avatar, 60 * 24 * 7) : '';

    res.json({ 
      token, 
      user: { id: employee.id, name: employee.name, role: employee.role, department: employee.department, email: employee.email, avatar } 
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: error.message });
  }
});

router.put('/change-password', authenticate, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  try {
    const employee = await prisma.employee.findUnique({ where: { id: req.user.id } });
    if (!employee) return res.status(404).json({ error: 'User not found' });
    
    const isMatch = await bcrypt.compare(currentPassword, employee.password);
    if (!isMatch) return res.status(400).json({ error: 'Incorrect current password' });
    
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.employee.update({
      where: { id: req.user.id },
      data: { password: hashedPassword }
    });
    
    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/logout', authenticate, async (req, res) => {
  try {
    // DO NOT reset deviceId on logout to enforce single device lock.
    // If an employee wants to use a new device, the admin must reset it manually.
    res.json({ message: 'Logged out successfully.' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Failed to logout' });
  }
});

module.exports = router;
