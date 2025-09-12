import { google } from 'googleapis';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const SHARED_FOLDER_ID = '1kOxeZmkRKF5G76kIFAM6baF-Wst6bSIP'; // Your output folder ID
const TOKEN_PATH = path.join(process.cwd(), 'scripts', 'drive', 'oauth2-tokens.json');

async function getAuthenticatedClient() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    console.error('❌ Missing OAuth2 credentials in .env.local');
    process.exit(1);
  }

  const oauth2Client = new google.auth.OAuth2(
    clientId,
    clientSecret,
    'http://localhost:4000/oauth2callback'
  );

  // Load existing tokens
  if (fs.existsSync(TOKEN_PATH)) {
    const tokens = JSON.parse(fs.readFileSync(TOKEN_PATH, 'utf8'));
    oauth2Client.setCredentials(tokens);
    console.log('🔑 Using existing OAuth2 tokens');
  } else {
    console.error('❌ No OAuth2 tokens found. Run oauth2-test.ts first');
    process.exit(1);
  }

  return oauth2Client;
}

async function listSharedCSVs() {
  try {
    console.log('🚀 Reading CSV files from shared folder...');
    
    const oauth2Client = await getAuthenticatedClient();
    const drive = google.drive({ version: 'v3', auth: oauth2Client });

    // List all CSV files in the shared folder
    const response = await drive.files.list({
      q: `'${SHARED_FOLDER_ID}' in parents and mimeType = 'text/csv' and trashed = false`,
      fields: 'files(id, name, modifiedTime, size)',
      orderBy: 'name'
    });

    const csvFiles = response.data.files || [];
    console.log(`📊 Found ${csvFiles.length} CSV files:`);

    // Group by week
    const filesByWeek: Record<string, any[]> = {};
    
    csvFiles.forEach(file => {
      const weekMatch = file.name?.match(/^(WK\d{2}\.2025)/);
      if (weekMatch) {
        const week = weekMatch[1];
        if (!filesByWeek[week]) filesByWeek[week] = [];
        filesByWeek[week].push(file);
      }
    });

    // Display grouped results
    Object.keys(filesByWeek).sort().forEach(week => {
      const files = filesByWeek[week];
      console.log(`\n📁 ${week} (${files.length} files):`);
      files.forEach(file => {
        const size = file.size ? ` (${Math.round(parseInt(file.size) / 1024)}KB)` : '';
        const modified = file.modifiedTime ? new Date(file.modifiedTime).toLocaleDateString() : '';
        console.log(`  - ${file.name}${size} - ${modified}`);
      });
    });

    console.log(`\n📊 Summary: ${csvFiles.length} CSV files across ${Object.keys(filesByWeek).length} weeks`);
    
    return csvFiles;

  } catch (error: any) {
    console.error('❌ Error reading shared CSVs:', error.message);
    if (error.response) {
      console.error('Error details:', error.response.data);
    }
    return [];
  }
}

async function downloadCSV(fileId: string, fileName: string) {
  try {
    const oauth2Client = await getAuthenticatedClient();
    const drive = google.drive({ version: 'v3', auth: oauth2Client });

    // Download the file
    const response = await drive.files.get({
      fileId: fileId,
      alt: 'media'
    }, { responseType: 'stream' });

    // Save to public/data folder for app access
    const downloadDir = path.join(process.cwd(), 'public', 'data', 'direct-debit-csvs');
    if (!fs.existsSync(downloadDir)) {
      fs.mkdirSync(downloadDir, { recursive: true });
      console.log(`📁 Created downloads directory: ${downloadDir}`);
    }

    // Sanitize filename to avoid filesystem issues
    const sanitizedFileName = fileName.replace(/[<>:"/\\|?*]/g, '_');
    const filePath = path.join(downloadDir, sanitizedFileName);
    const writeStream = fs.createWriteStream(filePath);
    
    response.data.pipe(writeStream);
    
    return new Promise((resolve, reject) => {
      writeStream.on('finish', () => {
        console.log(`✅ Downloaded: ${sanitizedFileName}`);
        resolve(filePath);
      });
      writeStream.on('error', (error) => {
        console.error(`❌ Error writing file ${sanitizedFileName}:`, error.message);
        reject(error);
      });
    });

  } catch (error: any) {
    console.error(`❌ Error downloading ${fileName}:`, error.message);
    return null;
  }
}

async function downloadAllCSVs() {
  try {
    console.log('🚀 Downloading all CSV files...');
    
    const csvFiles = await listSharedCSVs();
    
    if (csvFiles.length === 0) {
      console.log('❌ No CSV files found to download');
      return;
    }

    console.log(`\n📥 Downloading ${csvFiles.length} files...`);
    
    for (const file of csvFiles) {
      await downloadCSV(file.id!, file.name!);
    }

    console.log('🎉 All files downloaded successfully!');

  } catch (error: any) {
    console.error('❌ Error downloading CSVs:', error.message);
  }
}

async function main() {
  const command = process.argv[2];
  
  switch (command) {
    case 'list':
      await listSharedCSVs();
      break;
    case 'download':
      await downloadAllCSVs();
      break;
    default:
      console.log('Usage:');
      console.log('  npm run drive:read list     - List CSV files in shared folder');
      console.log('  npm run drive:read download - Download all CSV files');
      break;
  }
}

main().catch(err => {
  console.error('Script error:', err);
  process.exit(1);
});
