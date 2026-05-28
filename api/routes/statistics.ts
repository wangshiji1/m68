import { Router, Request, Response } from 'express';
import { contractDao } from '../db/dao';

const router = Router();

router.get('/summary', (req: Request, res: Response) => {
  try {
    const stats = contractDao.getStatistics();
    res.json(stats);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
