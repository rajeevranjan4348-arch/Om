import { Type, FunctionDeclaration } from '@google/genai';

export const googleWorkspaceDeclarations: FunctionDeclaration[] = [
  {
    name: 'upload_drive_file',
    description: 'Upload a file to Google Drive.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, description: 'Name of the file' },
        mimeType: { type: Type.STRING, description: 'MIME type (e.g., text/plain)' },
        content: { type: Type.STRING, description: 'Content of the file' }
      },
      required: ['name', 'content']
    }
  },
  {
    name: 'create_calendar_event',
    description: 'Create a new event in Google Calendar.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        summary: { type: Type.STRING, description: 'Title of the event' },
        description: { type: Type.STRING, description: 'Description of the event' },
        startTime: { type: Type.STRING, description: 'Start time in ISO format (e.g., 2026-04-01T10:00:00Z)' },
        endTime: { type: Type.STRING, description: 'End time in ISO format (e.g., 2026-04-01T11:00:00Z)' }
      },
      required: ['summary', 'startTime', 'endTime']
    }
  },
  {
    name: 'read_email',
    description: 'Read the full content of a specific email.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        messageId: { type: Type.STRING, description: 'The ID of the email message' }
      },
      required: ['messageId']
    }
  },
  {
    name: 'delete_drive_file',
    description: 'Delete a file from Google Drive.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        fileId: { type: Type.STRING, description: 'The ID of the file to delete' }
      },
      required: ['fileId']
    }
  },
  {
    name: 'delete_calendar_event',
    description: 'Delete an event from Google Calendar.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        eventId: { type: Type.STRING, description: 'The ID of the event to delete' }
      },
      required: ['eventId']
    }
  },
  {
    name: 'get_latest_emails',
    description: 'Get the latest emails from the user\'s Gmail inbox.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        maxResults: { type: Type.NUMBER, description: 'Number of emails to retrieve (default 5)' },
        query: { type: Type.STRING, description: 'Optional search query (e.g., "from:boss@example.com")' }
      }
    }
  },
  {
    name: 'send_email',
    description: 'Send an email via the user\'s Gmail account.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        to: { type: Type.STRING, description: 'Recipient email address' },
        subject: { type: Type.STRING, description: 'Email subject' },
        body: { type: Type.STRING, description: 'Email body content' }
      },
      required: ['to', 'subject', 'body']
    }
  },
  {
    name: 'list_drive_files',
    description: 'List files in the user\'s Google Drive.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        maxResults: { type: Type.NUMBER, description: 'Number of files to retrieve (default 10)' },
        query: { type: Type.STRING, description: 'Optional search query (e.g., "name contains \'budget\'")' }
      }
    }
  },
  {
    name: 'get_upcoming_events',
    description: 'Get upcoming events from the user\'s Google Calendar.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        maxResults: { type: Type.NUMBER, description: 'Number of events to retrieve (default 5)' }
      }
    }
  },
  {
    name: 'get_contacts',
    description: 'Get the user\'s Google Contacts.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        maxResults: { type: Type.NUMBER, description: 'Number of contacts to retrieve (default 10)' },
        query: { type: Type.STRING, description: 'Optional search query to filter contacts by name or email' }
      }
    }
  },
  {
    name: 'read_google_doc',
    description: 'Read the contents of a Google Doc.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        documentId: { type: Type.STRING, description: 'The ID of the Google Doc to read' }
      },
      required: ['documentId']
    }
  },
  {
    name: 'read_google_sheet',
    description: 'Read data from a Google Sheet.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        spreadsheetId: { type: Type.STRING, description: 'The ID of the Google Sheet' },
        range: { type: Type.STRING, description: 'The A1 notation of the values to retrieve (e.g., "Sheet1!A1:D5")' }
      },
      required: ['spreadsheetId', 'range']
    }
  }
];

export async function executeWorkspaceTool(name: string, args: any, tokens: any, onTokensRefreshed: (newTokens: any) => void) {
  let accessToken = tokens.access_token;
  
  const makeRequest = async (url: string, options: any = {}) => {
    let res = await fetch(url, {
      ...options,
      headers: { ...options.headers, Authorization: `Bearer ${accessToken}` }
    });
    
    if (res.status === 401 && tokens.refresh_token) {
      // Refresh token
      const refreshRes = await fetch('/api/auth/google/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: tokens.refresh_token })
      });
      if (refreshRes.ok) {
        const newTokens = await refreshRes.json();
        accessToken = newTokens.access_token;
        onTokensRefreshed({ ...tokens, ...newTokens });
        
        // Retry request
        res = await fetch(url, {
          ...options,
          headers: { ...options.headers, Authorization: `Bearer ${accessToken}` }
        });
      }
    }
    return res;
  };

  try {
    switch (name) {
      case 'read_email': {
        const res = await makeRequest(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${args.messageId}?format=full`);
        const data = await res.json();
        if (!data.payload) return "Email not found or empty.";
        
        let body = "";
        if (data.payload.parts) {
          const textPart = data.payload.parts.find((p: any) => p.mimeType === 'text/plain');
          if (textPart && textPart.body && textPart.body.data) {
            body = atob(textPart.body.data.replace(/-/g, '+').replace(/_/g, '/'));
          }
        } else if (data.payload.body && data.payload.body.data) {
          body = atob(data.payload.body.data.replace(/-/g, '+').replace(/_/g, '/'));
        }
        
        const headers = data.payload.headers || [];
        return {
          id: data.id,
          subject: headers.find((h:any) => h.name === 'Subject')?.value,
          from: headers.find((h:any) => h.name === 'From')?.value,
          date: headers.find((h:any) => h.name === 'Date')?.value,
          body: body || "Could not decode email body."
        };
      }
      case 'upload_drive_file': {
        const boundary = '-------314159265358979323846';
        const delimiter = "\r\n--" + boundary + "\r\n";
        const close_delim = "\r\n--" + boundary + "--";
        const contentType = args.mimeType || 'text/plain';
        const metadata = { name: args.name, mimeType: contentType };
        
        const multipartRequestBody =
            delimiter +
            'Content-Type: application/json\r\n\r\n' +
            JSON.stringify(metadata) +
            delimiter +
            'Content-Type: ' + contentType + '\r\n\r\n' +
            args.content +
            close_delim;

        const res = await makeRequest(`https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart`, {
          method: 'POST',
          headers: {
            'Content-Type': `multipart/related; boundary=${boundary}`
          },
          body: multipartRequestBody
        });
        const data = await res.json();
        return data.id ? `File uploaded successfully (ID: ${data.id})` : `Failed to upload file: ${JSON.stringify(data)}`;
      }
      case 'create_calendar_event': {
        const event = {
          summary: args.summary,
          description: args.description,
          start: { dateTime: args.startTime },
          end: { dateTime: args.endTime }
        };
        const res = await makeRequest(`https://www.googleapis.com/calendar/v3/calendars/primary/events`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(event)
        });
        const data = await res.json();
        return data.id ? `Event created successfully (Link: ${data.htmlLink})` : `Failed to create event: ${JSON.stringify(data)}`;
      }
      case 'delete_drive_file': {
        const res = await makeRequest(`https://www.googleapis.com/drive/v3/files/${args.fileId}`, {
          method: 'DELETE'
        });
        if (res.ok) return `File ${args.fileId} deleted successfully.`;
        const data = await res.json();
        return `Failed to delete file: ${JSON.stringify(data)}`;
      }
      case 'delete_calendar_event': {
        const res = await makeRequest(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${args.eventId}`, {
          method: 'DELETE'
        });
        if (res.ok) return `Event ${args.eventId} deleted successfully.`;
        const data = await res.json();
        return `Failed to delete event: ${JSON.stringify(data)}`;
      }
      case 'get_latest_emails': {
        const res = await makeRequest(`https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${args.maxResults || 5}&q=${encodeURIComponent(args.query || '')}`);
        const data = await res.json();
        if (!data.messages) return "No emails found.";
        
        const emails = await Promise.all(data.messages.map(async (msg: any) => {
          const msgRes = await makeRequest(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`);
          const msgData = await msgRes.json();
          const headers = msgData.payload?.headers || [];
          return {
            id: msg.id,
            snippet: msgData.snippet,
            subject: headers.find((h:any) => h.name === 'Subject')?.value,
            from: headers.find((h:any) => h.name === 'From')?.value,
            date: headers.find((h:any) => h.name === 'Date')?.value,
          };
        }));
        return emails;
      }
      case 'send_email': {
        const emailLines = [
          `To: ${args.to}`,
          `Subject: ${args.subject}`,
          '',
          args.body
        ];
        const email = emailLines.join('\n');
        const base64EncodedEmail = btoa(unescape(encodeURIComponent(email))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        
        const res = await makeRequest(`https://gmail.googleapis.com/gmail/v1/users/me/messages/send`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ raw: base64EncodedEmail })
        });
        const data = await res.json();
        return data.id ? `Email sent successfully (ID: ${data.id})` : `Failed to send email: ${JSON.stringify(data)}`;
      }
      case 'list_drive_files': {
        const res = await makeRequest(`https://www.googleapis.com/drive/v3/files?pageSize=${args.maxResults || 10}&q=${encodeURIComponent(args.query || '')}&fields=files(id,name,mimeType,modifiedTime)`);
        const data = await res.json();
        return data.files || "No files found.";
      }
      case 'get_upcoming_events': {
        const timeMin = new Date().toISOString();
        const res = await makeRequest(`https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${timeMin}&maxResults=${args.maxResults || 5}&orderBy=startTime&singleEvents=true`);
        const data = await res.json();
        if (!data.items) return "No upcoming events.";
        return data.items.map((item: any) => ({
          id: item.id,
          summary: item.summary,
          start: item.start?.dateTime || item.start?.date,
          end: item.end?.dateTime || item.end?.date,
          link: item.htmlLink
        }));
      }
      case 'get_contacts': {
        const maxResults = args.maxResults || 10;
        let url = `https://people.googleapis.com/v1/people/me/connections?personFields=names,emailAddresses,phoneNumbers&pageSize=${maxResults}`;
        if (args.query) {
           url = `https://people.googleapis.com/v1/people:searchContacts?query=${encodeURIComponent(args.query)}&readMask=names,emailAddresses,phoneNumbers&pageSize=${maxResults}`;
        }
        const res = await makeRequest(url);
        const data = await res.json();
        return data.connections || data.results || "No contacts found.";
      }
      case 'read_google_doc': {
        const res = await makeRequest(`https://docs.googleapis.com/v1/documents/${args.documentId}`);
        const data = await res.json();
        
        let textContent = '';
        if (data.body && data.body.content) {
          data.body.content.forEach((element: any) => {
            if (element.paragraph && element.paragraph.elements) {
              element.paragraph.elements.forEach((el: any) => {
                if (el.textRun && el.textRun.content) {
                  textContent += el.textRun.content;
                }
              });
            }
          });
        }
        return { title: data.title, content: textContent };
      }
      case 'read_google_sheet': {
        const res = await makeRequest(`https://sheets.googleapis.com/v4/spreadsheets/${args.spreadsheetId}/values/${encodeURIComponent(args.range)}`);
        return await res.json();
      }
      default:
        throw new Error(`Unknown workspace tool: ${name}`);
    }
  } catch (error: any) {
    console.error(`Error executing ${name}:`, error);
    return `Error executing tool: ${error.message}`;
  }
}
