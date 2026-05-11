const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const os = require('os');

router.get('/select', (req, res) => {
  try {
    let selectedPath = null;

    if (process.platform === 'darwin') {
      selectedPath = execSync(
        `osascript -e 'POSIX path of (choose folder with prompt "テストケースフォルダを選択")'`,
        { encoding: 'utf-8', timeout: 60000 }
      ).trim();
    } else if (process.platform === 'win32') {
      const ps = `Add-Type -AssemblyName System.Windows.Forms; $f = New-Object System.Windows.Forms.FolderBrowserDialog; $f.Description = 'テストケースフォルダを選択'; if ($f.ShowDialog() -eq 'OK') { $f.SelectedPath } else { '' }`;
      selectedPath = execSync(`powershell -Command "${ps}"`, { encoding: 'utf-8', timeout: 60000 }).trim();
    } else {
      selectedPath = execSync(
        `zenity --file-selection --directory --title="テストケースフォルダを選択" 2>/dev/null`,
        { encoding: 'utf-8', timeout: 60000 }
      ).trim();
    }

    if (!selectedPath) {
      return res.json({ canceled: true });
    }

    if (selectedPath.endsWith('/')) {
      selectedPath = selectedPath.slice(0, -1);
    }

    if (!fs.existsSync(selectedPath)) {
      return res.status(400).json({ error: 'フォルダが見つかりません' });
    }

    res.json({ path: selectedPath });
  } catch (err) {
    if (err.status === 1 || err.message.includes('User canceled')) {
      return res.json({ canceled: true });
    }
    res.status(500).json({ error: 'フォルダ選択に失敗しました' });
  }
});

router.get('/browse', (req, res) => {
  const dirPath = req.query.path || os.homedir();

  try {
    if (!fs.existsSync(dirPath)) {
      return res.status(400).json({ error: 'パスが見つかりません' });
    }

    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    const dirs = entries
      .filter(e => e.isDirectory() && !e.name.startsWith('.'))
      .map(e => ({
        name: e.name,
        path: path.join(dirPath, e.name),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    res.json({ current: dirPath, directories: dirs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
