import http from 'http';
import url from 'url';
import fs from 'fs';
import path from 'path';

const PORT = 4000;

const server = http.createServer((req, res) => {
  const parsedUrl = url.parse(req.url, true);
  
  if (parsedUrl.pathname === '/oauth2callback') {
    const code = parsedUrl.query.code;
    const error = parsedUrl.query.error;
    
    if (error) {
      res.writeHead(400, {'Content-Type': 'text/html'});
      res.end(`
        <h1>❌ OAuth2 Error</h1>
        <p>Error: ${error}</p>
        <p>Description: ${parsedUrl.query.error_description || 'No description'}</p>
      `);
      return;
    }
    
    if (code) {
      res.writeHead(200, {'Content-Type': 'text/html'});
      res.end(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>OAuth2 Success</title>
          <style>
            body { font-family: Arial, sans-serif; max-width: 600px; margin: 50px auto; padding: 20px; }
            .code { background: #f0f0f0; padding: 15px; border-radius: 5px; font-family: monospace; word-break: break-all; margin: 20px 0; }
            .success { color: #28a745; }
            .instructions { background: #e7f3ff; padding: 15px; border-radius: 5px; margin: 20px 0; }
          </style>
        </head>
        <body>
          <h1 class="success">✅ OAuth2 Authorization Successful!</h1>
          <p>Your authorization code has been received:</p>
          <div class="code">${code}</div>
          <div class="instructions">
            <h3>Next Steps:</h3>
            <ol>
              <li>Copy the code above</li>
              <li>Go back to your terminal</li>
              <li>Paste the code when prompted</li>
            </ol>
          </div>
          <p><small>You can close this window after copying the code.</small></p>
        </body>
        </html>
      `);
    } else {
      res.writeHead(200, {'Content-Type': 'text/html'});
      res.end(`
        <h1>OAuth2 Callback Server</h1>
        <p>Waiting for OAuth2 callback...</p>
        <p>This server is running on port ${PORT}</p>
      `);
    }
  } else if (parsedUrl.pathname === '/health') {
    res.writeHead(200, {'Content-Type': 'application/json'});
    res.end(JSON.stringify({ status: 'ok', port: PORT }));
  } else {
    res.writeHead(404, {'Content-Type': 'text/html'});
    res.end(`
      <h1>404 - Not Found</h1>
      <p>Available endpoints:</p>
      <ul>
        <li><a href="/oauth2callback">/oauth2callback</a> - OAuth2 callback handler</li>
        <li><a href="/health">/health</a> - Health check</li>
      </ul>
    `);
  }
});

server.listen(PORT, () => {
  console.log(`🚀 OAuth2 Callback Server running on http://localhost:${PORT}`);
  console.log(`📋 Available endpoints:`);
  console.log(`   - http://localhost:${PORT}/oauth2callback`);
  console.log(`   - http://localhost:${PORT}/health`);
  console.log(`\n💡 Ready for OAuth2 callbacks!`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down OAuth2 callback server...');
  server.close(() => {
    console.log('✅ Server closed');
    process.exit(0);
  });
});
