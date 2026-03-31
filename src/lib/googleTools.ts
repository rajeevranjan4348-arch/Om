import { FunctionDeclaration, Type } from '@google/genai';

export const googleToolsDeclarations: FunctionDeclaration[] = [
  {
    name: 'githubReadRepo',
    description: 'Read repository information or file contents from GitHub.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        owner: {
          type: Type.STRING,
          description: 'Repository owner (username or organization)',
        },
        repo: {
          type: Type.STRING,
          description: 'Repository name',
        },
        path: {
          type: Type.STRING,
          description: 'Optional file path to read specific file content',
        }
      },
      required: ['owner', 'repo']
    }
  }
];

export async function executeGoogleTool(name: string, args: any): Promise<any> {
  const githubToken = sessionStorage.getItem('github_token'); // Optional, can be set by user

  try {
    switch (name) {
      case 'githubReadRepo': {
        const headers: any = { 'Accept': 'application/vnd.github.v3+json' };
        if (githubToken) headers['Authorization'] = `token ${githubToken}`;
        
        let url = `https://api.github.com/repos/${args.owner}/${args.repo}`;
        if (args.path) {
          url += `/contents/${args.path}`;
        }
        
        const res = await fetch(url, { headers });
        const data = await res.json();
        
        if (args.path && data.content) {
          try {
            data.decodedContent = atob(data.content);
          } catch (e) {
            data.decodedContent = '[Binary or un-decodable content]';
          }
        }
        return data;
      }

      default:
        return { error: `Tool ${name} not implemented.` };
    }
  } catch (error: any) {
    return { error: error.message || String(error) };
  }
}
