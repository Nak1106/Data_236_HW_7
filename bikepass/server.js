import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';

import runAgent from './agent/reactAgent.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(morgan('dev'));
app.use(express.json());

const upload = multer({ dest: path.join(__dirname, 'uploads') });

app.use(express.static(path.join(__dirname, 'public')));

// POST /api/agent/run  -> multipart: csv file + JSON fields
app.post('/api/agent/run', upload.single('trips'), async (req, res) => {
  try {
    const { pricingUrl, city } = req.body;
    if (!req.file || !pricingUrl) {
      return res.status(400).json({ message: 'CSV and pricingUrl are required.' });
    }

    const result = await runAgent({
      csvPath: req.file.path,
      pricingUrl,
      city: city || 'NYC',
      maxSteps: 6
    });

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Agent failed.', error: String(err) });
  }
});

const PORT = process.env.PORT || 5173;
app.listen(PORT, () => console.log(`bikepass listening on :${PORT}`));

