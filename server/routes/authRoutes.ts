import { Router } from 'express';
import { z } from 'zod';
import { dataStore } from '../store/dataStore';
import {
  requireAuth,
  signAuthToken,
  verifyPassword,
} from '../middleware/auth';
import { AuthenticatedRequest } from '../types/api';

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

router.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid email and password are required' });
    return;
  }

  const user = dataStore.users.find(
    (u) => u.email.toLowerCase() === parsed.data.email.toLowerCase()
  );
  if (!user || !user.isActive) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const valid = await verifyPassword(user.passwordHash, parsed.data.password);
  if (!valid) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const publicUser = {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    facilityId: user.facilityId,
  };

  const token = signAuthToken(publicUser);
  dataStore.appendAudit(publicUser, 'System', 'User Logged In', `${user.email} authenticated.`);
  res.json({ token, user: publicUser });
});

router.post('/logout', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.user) {
    dataStore.appendAudit(req.user, 'System', 'User Logged Out', `${req.user.email} signed out.`);
  }
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

export default router;
