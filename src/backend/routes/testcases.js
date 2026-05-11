const express = require('express');
const router = express.Router();
const {
  loadTestCases,
  createTestCase,
  updateTestCase,
  deleteTestCase,
  optimizeNumbers,
  getStats,
  exportExcel,
} = require('../services/testcase');

router.get('/', (req, res) => {
  const { dir } = req.query;
  if (!dir) return res.status(400).json({ error: 'dir パラメータが必要です' });

  try {
    const { testCases, errors, warnings } = loadTestCases(dir);
    const stats = getStats(testCases);
    res.json({ testCases, errors, warnings, stats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', (req, res) => {
  const { dir } = req.query;
  if (!dir) return res.status(400).json({ error: 'dir パラメータが必要です' });

  try {
    const testCase = createTestCase(dir, req.body);
    res.status(201).json({ testCase });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/:filename', (req, res) => {
  const { dir } = req.query;
  if (!dir) return res.status(400).json({ error: 'dir パラメータが必要です' });

  try {
    const testCase = updateTestCase(dir, req.params.filename, req.body);
    res.json({ testCase });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/:filename', (req, res) => {
  const { dir } = req.query;
  if (!dir) return res.status(400).json({ error: 'dir パラメータが必要です' });

  try {
    deleteTestCase(dir, req.params.filename);
    res.json({ message: '削除しました' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/optimize', (req, res) => {
  const { dir } = req.query;
  if (!dir) return res.status(400).json({ error: 'dir パラメータが必要です' });

  try {
    const result = optimizeNumbers(dir);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/export', async (req, res) => {
  const { dir } = req.query;
  if (!dir) return res.status(400).json({ error: 'dir パラメータが必要です' });

  try {
    const { testCases } = loadTestCases(dir);
    const buffer = await exportExcel(testCases);
    const date = new Date().toISOString().slice(0, 10);
    const encodedName = encodeURIComponent(`テスト仕様書_${date}.xlsx`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="test_spec_${date}.xlsx"; filename*=UTF-8''${encodedName}`);
    res.send(Buffer.from(buffer));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
