const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const csvParser = require('csv-parser');
const createCsvWriter = require('csv-writer').createObjectCsvWriter;

const app = express();
const PORT = process.env.PORT || 3000;

// Default to the original example
let currentCsvPath = path.join(__dirname, 'example', 'RequirementsElements.csv');

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Helper to read CSV
const readCSV = () => {
    return new Promise((resolve, reject) => {
        const results = [];

        let pathToRead = currentCsvPath;
        const tempPath = getTempCsvPath();
        if (fs.existsSync(tempPath)) {
            pathToRead = tempPath;
        } else if (!fs.existsSync(currentCsvPath)) {
            // Return empty array if file doesn't exist
            resolve([]);
            return;
        }

        fs.createReadStream(pathToRead)
            .pipe(csvParser())
            .on('data', (data) => results.push(data))
            .on('end', () => resolve(results))
            .on('error', (error) => reject(error));
    });
};

const getTempCsvPath = () => {
    const parsed = path.parse(currentCsvPath);
    return path.join(parsed.dir, `${parsed.name}_tmp${parsed.ext}`);
};

// Helper to write CSV
const writeCSV = async (data, isTemp = false) => {
    const targetPath = isTemp ? getTempCsvPath() : currentCsvPath;

    // Ensure directory exists
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }

    const csvWriter = createCsvWriter({
        path: targetPath,
        header: [
            { id: 'Numer', title: 'Numer' },
            { id: 'Type', title: 'Type' },
            { id: 'Requirement/Element', title: 'Requirement/Element' },
            { id: 'Source', title: 'Source' },
            { id: 'Fulfills', title: 'Fulfills' },
            { id: 'Met', title: 'Met' }
        ]
    });

    await csvWriter.writeRecords(data);
};

// Helper to find CSV files in root and example dir
const findCsvFiles = () => {
    const files = [];

    // Check root
    try {
        const rootFiles = fs.readdirSync(__dirname);
        rootFiles.forEach(f => {
            if (f.endsWith('.csv')) {
                files.push({
                    name: f,
                    path: path.join(__dirname, f),
                    relativePath: f
                });
            }
        });
    } catch (e) { console.error('Error reading root dir:', e); }

    // Check example dir
    try {
        const exampleDir = path.join(__dirname, 'example');
        if (fs.existsSync(exampleDir)) {
            const exampleFiles = fs.readdirSync(exampleDir);
            exampleFiles.forEach(f => {
                if (f.endsWith('.csv')) {
                    files.push({
                        name: f,
                        path: path.join(exampleDir, f),
                        relativePath: `example/${f}`
                    });
                }
            });
        }
    } catch (e) { console.error('Error reading example dir:', e); }

    return files;
};

// API Endpoints

// File Management APIs
app.get('/api/files', (req, res) => {
    const files = findCsvFiles();
    const currentRelative = path.relative(__dirname, currentCsvPath);
    res.json({
        files,
        currentFile: currentRelative
    });
});

app.post('/api/files/load', (req, res) => {
    const { relPath } = req.body;
    if (!relPath) return res.status(400).json({ error: 'Missing path' });

    // Prevent directory traversal
    const newPath = path.resolve(__dirname, relPath);
    if (!newPath.startsWith(__dirname)) {
        return res.status(403).json({ error: 'Invalid path' });
    }

    currentCsvPath = newPath;
    res.json({ success: true, currentFile: relPath });
});

app.post('/api/files/new', async (req, res) => {
    const { filename } = req.body;
    if (!filename || !filename.endsWith('.csv')) {
        return res.status(400).json({ error: 'Invalid filename, must end in .csv' });
    }

    const newPath = path.join(__dirname, filename);
    currentCsvPath = newPath;

    // Write an empty file to disk immediately so it exists for future reads/writes
    try {
        await writeCSV([]);
        res.json({ success: true, currentFile: filename });
    } catch (error) {
        console.error('Error creating new file:', error);
        res.status(500).json({ error: 'Failed to create new file' });
    }
});


// Data APIs
app.get('/api/requirements', async (req, res) => {
    try {
        const data = await readCSV();
        res.json(data);
    } catch (error) {
        console.error('Error reading CSV:', error);
        res.status(500).json({ error: 'Failed to read data' });
    }
});

app.post('/api/save-temp', async (req, res) => {
    try {
        const newData = req.body;
        if (!Array.isArray(newData)) {
            return res.status(400).json({ error: 'Data must be an array' });
        }
        await writeCSV(newData, true); // true = save as temp
        res.json({ success: true, message: 'Temp data saved' });
    } catch (error) {
        console.error('Error writing temp CSV:', error);
        res.status(500).json({ error: 'Failed to save temp data' });
    }
});

app.post('/api/requirements', async (req, res) => {
    try {
        const newData = req.body;
        if (!Array.isArray(newData)) {
            return res.status(400).json({ error: 'Data must be an array' });
        }
        await writeCSV(newData, false); // false = save to main file

        // Clean up the temp file if it exists
        const tempPath = getTempCsvPath();
        if (fs.existsSync(tempPath)) {
            await fs.promises.unlink(tempPath);
        }

        res.json({ success: true, message: 'Data saved successfully' });
    } catch (error) {
        console.error('Error writing CSV:', error);
        res.status(500).json({ error: 'Failed to save data' });
    }
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
