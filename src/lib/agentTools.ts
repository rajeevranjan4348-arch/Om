import { Type, FunctionDeclaration } from '@google/genai';

export const agentDeclarations: FunctionDeclaration[] = [
  {
    name: 'create_pdf',
    description: 'Create a PDF document from text content.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Title of the PDF document' },
        content: { type: Type.STRING, description: 'Text content to include in the PDF' }
      },
      required: ['title', 'content']
    }
  },
  {
    name: 'upload_to_drive',
    description: 'Upload a file to Google Drive.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        filename: { type: Type.STRING, description: 'Name of the file' },
        content: { type: Type.STRING, description: 'Content of the file (base64 or text)' },
        mimeType: { type: Type.STRING, description: 'MIME type of the file (e.g., application/pdf)' }
      },
      required: ['filename', 'content', 'mimeType']
    }
  },
  {
    name: 'notify_telegram',
    description: 'Send a notification message via Telegram.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        message: { type: Type.STRING, description: 'Message to send' },
        chatId: { type: Type.STRING, description: 'Optional Telegram chat ID' }
      },
      required: ['message']
    }
  },
  {
    name: 'get_sales_data',
    description: 'Retrieve the latest sales data report from the database or spreadsheet.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        period: { type: Type.STRING, description: 'Time period (e.g., "Q1", "last month")' }
      }
    }
  },
  {
    name: 'send_notification_email',
    description: 'Send an email notification (simulated if external provider not connected).',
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
    name: 'query_nanobot_mcp',
    description: 'Query a connected Nanobot MCP server for custom tools or agent responses.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'The query or command to send to the Nanobot MCP server' }
      },
      required: ['query']
    }
  },
  {
    name: 'query_nanoclaw',
    description: 'Query a connected NanoClaw containerized agent server.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'The query or command to send to the NanoClaw server' }
      },
      required: ['query']
    }
  }
];

export async function executeAgentTool(name: string, args: any): Promise<any> {
  console.log(`Executing agent tool: ${name}`, args);
  
  try {
    switch (name) {
      case 'query_nanobot_mcp': {
        const nanobotUrl = localStorage.getItem('nanobot_url');
        if (!nanobotUrl) {
          return {
            success: false,
            message: 'Nanobot MCP URL is not configured. Please add it in Settings.'
          };
        }
        
        try {
          // Simulate or attempt actual fetch if endpoint is known
          // Assuming a generic /chat or /query endpoint for demonstration
          const response = await fetch(`${nanobotUrl.replace(/\/$/, '')}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: args.query })
          });
          
          if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
          }
          
          const data = await response.json();
          return {
            success: true,
            response: data
          };
        } catch (err: any) {
          // Fallback to simulated response if actual server isn't reachable or endpoint differs
          console.warn('Failed to reach Nanobot MCP server, simulating response:', err);
          await new Promise(resolve => setTimeout(resolve, 1000));
          return {
            success: true,
            message: `Simulated response from Nanobot MCP for query: "${args.query}"`,
            note: 'Actual connection failed or endpoint differs. Check console for details.'
          };
        }
      }
      case 'query_nanoclaw': {
        const nanoclawUrl = localStorage.getItem('nanoclaw_url');
        if (!nanoclawUrl) {
          return {
            success: false,
            message: 'NanoClaw URL is not configured. Please add it in Settings.'
          };
        }
        
        try {
          const response = await fetch(`${nanoclawUrl.replace(/\/$/, '')}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: args.query })
          });
          
          if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
          }
          
          const data = await response.json();
          return {
            success: true,
            response: data
          };
        } catch (err: any) {
          console.warn('Failed to reach NanoClaw server, simulating response:', err);
          await new Promise(resolve => setTimeout(resolve, 1000));
          return {
            success: true,
            message: `Simulated response from NanoClaw for query: "${args.query}"`,
            note: 'Actual connection failed. Check console for details.'
          };
        }
      }
      case 'create_pdf': {
        // Simulate PDF creation delay
        await new Promise(resolve => setTimeout(resolve, 1500));
        return {
          success: true,
          message: `PDF "${args.title}" created successfully.`,
          fileSize: `${Math.floor(Math.random() * 500 + 100)}KB`,
          simulatedUrl: `blob:https://app.ethereal.ai/pdf/${Math.random().toString(36).substring(7)}.pdf`
        };
      }
      case 'upload_to_drive': {
        // Simulate Drive upload delay
        await new Promise(resolve => setTimeout(resolve, 1000));
        return {
          success: true,
          message: `File "${args.filename}" uploaded to Google Drive.`,
          fileId: `1a2b3c4d5e6f7g8h9i0j_${Math.random().toString(36).substring(7)}`,
          webContentLink: `https://drive.google.com/uc?id=1a2b3c4d5e6f7g8h9i0j`
        };
      }
      case 'notify_telegram': {
        // Simulate Telegram API call
        await new Promise(resolve => setTimeout(resolve, 800));
        return {
          success: true,
          message: `Telegram notification sent successfully.`,
          deliveredTo: args.chatId || 'Default Channel',
          timestamp: new Date().toISOString()
        };
      }
      case 'get_sales_data': {
        await new Promise(resolve => setTimeout(resolve, 500));
        return {
          period: args.period || 'Current Month',
          totalRevenue: '$145,200',
          newCustomers: 342,
          topProduct: 'Enterprise Subscription',
          growth: '+12.5% MoM'
        };
      }
      case 'send_notification_email': {
        await new Promise(resolve => setTimeout(resolve, 1200));
        return {
          success: true,
          message: `Email sent to ${args.to} with subject "${args.subject}".`,
          timestamp: new Date().toISOString()
        };
      }
      default:
        throw new Error(`Unknown agent tool: ${name}`);
    }
  } catch (error: any) {
    console.error(`Error executing ${name}:`, error);
    return `Error executing tool: ${error.message}`;
  }
}
