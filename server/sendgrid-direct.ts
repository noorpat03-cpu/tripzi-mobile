import https from 'https';

interface EmailMessage {
  to: string;
  from: {
    email: string;
    name: string;
  };
  subject: string;
  html: string;
  text: string;
}

export async function sendEmailDirect(message: EmailMessage): Promise<boolean> {
  if (!process.env.SENDGRID_API_KEY) {
    throw new Error("SENDGRID_API_KEY environment variable must be set");
  }

  const postData = JSON.stringify({
    personalizations: [
      {
        to: [
          {
            email: message.to
          }
        ]
      }
    ],
    from: {
      email: message.from.email,
      name: message.from.name
    },
    subject: message.subject,
    content: [
      {
        type: "text/html",
        value: message.html
      },
      {
        type: "text/plain",
        value: message.text
      }
    ]
  });

  const options = {
    hostname: 'api.sendgrid.com',
    path: '/v3/mail/send',
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.SENDGRID_API_KEY}`,
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(postData)
    }
  };

  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        if (res.statusCode === 202) {
          console.log('Email sent successfully via SendGrid');
          resolve(true);
        } else {
          console.error('SendGrid error:', res.statusCode, data);
          reject(new Error(`SendGrid API error: ${res.statusCode} - ${data}`));
        }
      });
    });

    req.on('error', (error) => {
      console.error('HTTPS request error:', error);
      reject(error);
    });

    req.write(postData);
    req.end();
  });
}