import { google } from 'googleapis';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const SHARED_FOLDER_ID = '1kOxeZmkRKF5G76kIFAM6baF-Wst6bSIP'; // Your output folder ID
const TOKEN_PATH = path.join(process.cwd(), 'scripts', 'drive', 'oauth2-tokens.json');
const DATA_DIR = path.join(process.cwd(), 'public', 'data', 'direct-debit-csvs');
const LAST_SYNC_FILE = path.join(process.cwd(), 'public', 'data', 'last-direct-debit-sync.json');

interface SyncStatus {
  lastSync: string;
  lastProcessedWeek: string;
  totalFiles: number;
}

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

async function getSyncStatus(): Promise<SyncStatus> {
  if (fs.existsSync(LAST_SYNC_FILE)) {
    return JSON.parse(fs.readFileSync(LAST_SYNC_FILE, 'utf8'));
  }
  
  return {
    lastSync: '',
    lastProcessedWeek: '',
    totalFiles: 0
  };
}

async function saveSyncStatus(status: SyncStatus) {
  fs.writeFileSync(LAST_SYNC_FILE, JSON.stringify(status, null, 2));
}

async function downloadCSV(fileId: string, fileName: string): Promise<string | null> {
  try {
    const oauth2Client = await getAuthenticatedClient();
    const drive = google.drive({ version: 'v3', auth: oauth2Client });

    // Download the file
    const response = await drive.files.get({
      fileId: fileId,
      alt: 'media'
    }, { responseType: 'stream' });

    // Ensure data directory exists
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    // Sanitize filename: keep original name, only replace path separators
    const sanitizedFileName = fileName.replace(/[\/]/g, '_');
    const filePath = path.join(DATA_DIR, sanitizedFileName);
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

async function syncDirectDebitData() {
  try {
    console.log('🔄 Syncing Direct Debit data...');
    
    const syncStatus = await getSyncStatus();
    console.log(`📅 Last sync: ${syncStatus.lastSync || 'Never'}`);
    console.log(`📊 Last processed week: ${syncStatus.lastProcessedWeek || 'None'}`);
    
    const oauth2Client = await getAuthenticatedClient();
    const drive = google.drive({ version: 'v3', auth: oauth2Client });

    // List all CSV files in the shared folder (with pagination)
    let csvFiles: any[] = [];
    let nextPageToken: string | undefined;
    
    do {
      const response = await drive.files.list({
        q: `'${SHARED_FOLDER_ID}' in parents and mimeType = 'text/csv' and trashed = false`,
        fields: 'files(id, name, modifiedTime, size), nextPageToken',
        orderBy: 'name',
        pageSize: 1000,
        pageToken: nextPageToken
      });
      
      csvFiles = csvFiles.concat(response.data.files || []);
      nextPageToken = response.data.nextPageToken;
      
      console.log(`📊 Found ${csvFiles.length} CSV files so far...`);
    } while (nextPageToken);
    
    console.log(`📊 Total CSV files in shared folder: ${csvFiles.length}`);

    // Group by week and find new files
    const filesByWeek: Record<string, any[]> = {};
    let newFiles = 0;
    
    csvFiles.forEach(file => {
      const weekMatch = file.name?.match(/^(WK\d{2}\.2025)/);
      if (weekMatch) {
        const week = weekMatch[1];
        if (!filesByWeek[week]) filesByWeek[week] = [];
        filesByWeek[week].push(file);
        
        // Check if this is a new file
        const localPath = path.join(DATA_DIR, file.name!.replace(/[\/]/g, '_'));
        if (!fs.existsSync(localPath)) {
          newFiles++;
        }
      }
    });

    console.log(`📁 Found ${Object.keys(filesByWeek).length} weeks of data`);
    console.log(`🆕 ${newFiles} new files to download`);

    if (newFiles === 0) {
      console.log('✅ All files are up to date');
      return;
    }

    // Download new files
    console.log(`\n📥 Downloading ${newFiles} new files...`);
    
    for (const file of csvFiles) {
      const localPath = path.join(DATA_DIR, file.name!.replace(/[\/]/g, '_'));
      if (!fs.existsSync(localPath)) {
        await downloadCSV(file.id!, file.name!);
      }
    }

    // Update sync status
    const latestWeek = Object.keys(filesByWeek).sort().pop() || '';
    const newSyncStatus: SyncStatus = {
      lastSync: new Date().toISOString(),
      lastProcessedWeek: latestWeek,
      totalFiles: csvFiles.length
    };
    
    await saveSyncStatus(newSyncStatus);
    
    console.log('🎉 Sync complete!');
    console.log(`📊 Total files: ${csvFiles.length}`);
    console.log(`📅 Latest week: ${latestWeek}`);
    console.log(`💾 Data saved to: ${DATA_DIR}`);

  } catch (error: any) {
    console.error('❌ Sync error:', error.message);
  }
}

async function getDataSummary() {
  try {
    const syncStatus = await getSyncStatus();
    const files = fs.readdirSync(DATA_DIR);
    
    console.log('📊 Direct Debit Data Summary:');
    console.log(`📅 Last sync: ${syncStatus.lastSync || 'Never'}`);
    console.log(`📊 Last processed week: ${syncStatus.lastProcessedWeek || 'None'}`);
    console.log(`📁 Total files: ${syncStatus.totalFiles}`);
    console.log(`💾 Local files: ${files.length}`);
    console.log(`📂 Data directory: ${DATA_DIR}`);
    
    // Group local files by week
    const filesByWeek: Record<string, number> = {};
    files.forEach(file => {
      const weekMatch = file.match(/^(WK\d{2}\.2025)/);
      if (weekMatch) {
        const week = weekMatch[1];
        filesByWeek[week] = (filesByWeek[week] || 0) + 1;
      }
    });
    
    console.log('\n📁 Files by week:');
    Object.keys(filesByWeek).sort().forEach(week => {
      console.log(`  ${week}: ${filesByWeek[week]} files`);
    });

  } catch (error: any) {
    console.error('❌ Error getting summary:', error.message);
  }
}

async function main() {
  const command = process.argv[2];
  
  switch (command) {
    case 'sync':
      await syncDirectDebitData();
      break;
    case 'summary':
      await getDataSummary();
      break;
    default:
      console.log('Usage:');
      console.log('  npm run drive:sync sync     - Sync new Direct Debit data');
      console.log('  npm run drive:sync summary  - Show data summary');
      break;
  }
}

main().catch(err => {
  console.error('Script error:', err);
  process.exit(1);
});
