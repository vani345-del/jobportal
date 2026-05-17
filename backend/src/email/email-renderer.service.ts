import { Injectable } from '@nestjs/common';

@Injectable()
export class EmailRendererService {
  private readonly tokenPattern = /{{\s*([a-zA-Z0-9_.-]+)\s*}}/g;

  renderTemplate(content: string, variables: Record<string, unknown>): string {
    if (!content) return '';

    return content.replace(this.tokenPattern, (_match, token: string) => {
      const value = this.resolvePath(variables, token);
      if (value === null || value === undefined) {
        return '';
      }

      if (typeof value === 'string') {
        return value;
      }

      if (typeof value === 'number' || typeof value === 'boolean') {
        return String(value);
      }

      try {
        return JSON.stringify(value);
      } catch {
        return '';
      }
    });
  }

  renderSubject(content: string, variables: Record<string, unknown>): string {
    const rendered = this.renderTemplate(content || '', variables)
      .replace(/\s+/g, ' ')
      .trim();
    return rendered.slice(0, 255);
  }

  private resolvePath(source: Record<string, unknown>, path: string): unknown {
    const parts = path.split('.').filter(Boolean);
    let current: unknown = source;

    for (const part of parts) {
      if (
        !current ||
        typeof current !== 'object' ||
        !(part in (current as Record<string, unknown>))
      ) {
        return null;
      }

      current = (current as Record<string, unknown>)[part];
    }

    return current;
  }
}
