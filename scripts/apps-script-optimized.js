// Optimized Apps Script - Skip existing files to avoid Drive API limits
function downloadIndividualCSVsOptimized() {
  const PAYMENTS_FOLDER_ID = '1jrFs3O-NfayOaOFLKxeLdrf1hB_w5Z6b';
  const OUTPUT_FOLDER_NAME = 'Direct Debit Data - Individual CSVs';
  
  try {
    console.log('🚀 Starting optimized CSV download...');
    console.log(`⏰ Run time: ${new Date().toISOString()}`);
    
    // Get output folder
    const outputFolder = getOrCreateOutputFolder(OUTPUT_FOLDER_NAME);
    console.log(`📁 Output folder: ${outputFolder.getName()}`);
    
    // Get Payments folder
    const paymentsFolder = DriveApp.getFolderById(PAYMENTS_FOLDER_ID);
    console.log(`📁 Processing: ${paymentsFolder.getName()}`);
    
    // Get list of existing files in output folder (one API call)
    const existingFiles = {};
    const existingFileIterator = outputFolder.getFiles();
    while (existingFileIterator.hasNext()) {
      const file = existingFileIterator.next();
      existingFiles[file.getName()] = true;
    }
    console.log(`📊 Found ${Object.keys(existingFiles).length} existing files`);
    
    // Process weekly folders
    const weeklyFolders = paymentsFolder.getFolders();
    let totalFiles = 0;
    let newFiles = 0;
    let skippedFiles = 0;
    
    while (weeklyFolders.hasNext()) {
      const weekFolder = weeklyFolders.next();
      const weekName = weekFolder.getName();
      
      // Only process weekly folders
      if (weekName.match(/WK\d{2}\.2025/)) {
        console.log(`📁 Processing week: ${weekName}`);
        
        // Get all CSV files in this week (one API call per week)
        const csvFiles = weekFolder.getFilesByType(MimeType.CSV);
        const csvFileList = [];
        while (csvFiles.hasNext()) {
          csvFileList.push(csvFiles.next());
        }
        
        console.log(`  📄 Found ${csvFileList.length} CSV files in ${weekName}`);
        
        // Process each CSV file
        for (const csvFile of csvFileList) {
          const originalName = csvFile.getName();
          const newName = `${weekName} - ${originalName}`;
          
          totalFiles++;
          
          // Check if file already exists (no API call needed)
          if (existingFiles[newName]) {
            console.log(`  ⏭️ Skipping existing: ${newName}`);
            skippedFiles++;
          } else {
            // Copy the file
            csvFile.makeCopy(newName, outputFolder);
            console.log(`  ✅ New file: ${newName}`);
            newFiles++;
            // Add to our tracking to avoid duplicates in same run
            existingFiles[newName] = true;
          }
        }
      }
    }
    
    console.log(`🎉 Complete!`);
    console.log(`📊 Total files processed: ${totalFiles}`);
    console.log(`✅ New files: ${newFiles}`);
    console.log(`⏭️ Skipped existing: ${skippedFiles}`);
    
    if (newFiles > 0) {
      console.log(`📧 ${newFiles} new CSV files available for download`);
    }
    
  } catch (error) {
    console.error('❌ Script error:', error);
    console.error('Error details:', error.toString());
  }
}

function getOrCreateOutputFolder(folderName) {
  const folders = DriveApp.getFoldersByName(folderName);
  return folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);
}

// Function to check what weeks we have locally (for reference)
function checkLocalWeeks() {
  console.log('📅 Weeks we have locally:');
  console.log('WK01.2025, WK02.2025, WK03.2025, WK04.2025, WK06.2025, WK07.2025, WK33.2025, WK34.2025');
  console.log('📊 Total: 8 weeks with 177 files');
}

// Manual function to get output folder ID
function getOutputFolderId() {
  const folderName = 'Direct Debit Data - Individual CSVs';
  const folders = DriveApp.getFoldersByName(folderName);
  
  if (folders.hasNext()) {
    const folder = folders.next();
    console.log(`📁 Output folder ID: ${folder.getId()}`);
    console.log(`📁 Output folder name: ${folder.getName()}`);
    return folder.getId();
  } else {
    console.log('❌ Output folder not found. Run downloadIndividualCSVsOptimized() first.');
    return null;
  }
}

