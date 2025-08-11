// Standalone test for Tenzo API connection
// Run this with: npx tsx src/utils/testTenzoConnection.ts

import * as dotenv from 'dotenv';
dotenv.config();

async function testTenzoConnection() {
  console.log('🔍 Testing Tenzo API connection...\n');

  // Check if environment variables are loaded
  const clientId = process.env.TENZO_CLIENT_ID;
  const clientSecret = process.env.TENZO_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    console.error('❌ Environment variables not found!');
    console.error('Please ensure TENZO_CLIENT_ID and TENZO_CLIENT_SECRET are set in your .env file');
    console.error('Current values:');
    console.error('  TENZO_CLIENT_ID:', clientId ? '***' : 'NOT SET');
    console.error('  TENZO_CLIENT_SECRET:', clientSecret ? '***' : 'NOT SET');
    return;
  }

  console.log('✅ Environment variables loaded successfully');

  try {
    // Test 1: Basic authentication
    console.log('\n1. Testing authentication...');
    // OAuth token endpoint has no /v1 prefix
    const response = await fetch('https://api.gotenzo.com/oauth/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: clientId,
        client_secret: clientSecret,
      }),
    });

    if (!response.ok) {
      throw new Error(`Authentication failed: ${response.status} ${response.statusText}`);
    }

    const authData = await response.json();
    console.log('✅ Authentication successful');
    console.log('🔑 Token type:', authData.token_type);
    console.log('⏰ Expires in:', authData.expires_in, 'seconds');

    // Test 2: Get locations
    console.log('\n2. Testing locations endpoint...');
    const locationsResponse = await fetch('https://api.gotenzo.com/v1/locations', {
      headers: {
        'Authorization': `Bearer ${authData.access_token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!locationsResponse.ok) {
      throw new Error(`Locations request failed: ${locationsResponse.status} ${locationsResponse.statusText}`);
    }

    const locationsData = await locationsResponse.json();
    console.log('✅ Locations endpoint successful');
    console.log(`📍 Found ${locationsData.data?.length || 0} locations:`, locationsData.data?.map((loc: any) => loc.name) || []);

    console.log('\n🎉 All tests passed! Tenzo API integration is working.');

  } catch (error) {
    console.error('\n❌ Test failed:', error);
    
    if (error instanceof Error) {
      console.error('Error message:', error.message);
      
      // Check if it's an authentication error
      if (error.message.includes('authentication') || error.message.includes('401')) {
        console.error('\n🔑 Authentication failed. Please check:');
        console.error('1. TENZO_CLIENT_ID is set in .env');
        console.error('2. TENZO_CLIENT_SECRET is set in .env');
        console.error('3. Credentials are correct');
      }
      
      // Check if it's a network error
      if (error.message.includes('fetch') || error.message.includes('network')) {
        console.error('\n🌐 Network error. Please check:');
        console.error('1. Internet connection');
        console.error('2. Tenzo API is accessible');
        console.error('3. No CORS issues');
      }
    }
  }
}

// Run the test
testTenzoConnection();

export { testTenzoConnection };
