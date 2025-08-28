/*
 Build a concise capability map for selected Tenzo endpoints from the OpenAPI JSON.
 Outputs markdown to docs/Tenzo-Capability-Map.md

 Usage: npm run tenzo:map
*/
import fs from 'fs';
import path from 'path';

type AnyObject = Record<string, any>;

const ROOT = process.cwd();
const OPENAPI_PATH = path.join(ROOT, 'api-app', 'docs', 'tenzo-openapi.json');
const OUTPUT_PATH = path.join(ROOT, 'docs', 'Tenzo-Capability-Map.md');

const TARGET_ENDPOINTS: Array<{ label: string; path: string; method?: 'get' | 'post' } > = [
  { label: 'Sales by Day', path: '/public/v1/sales/day/' },
  { label: 'Sales: Time of Day', path: '/public/v1/sales/time_of_day/' },
  { label: 'Sales: Tickets', path: '/public/v1/sales/tickets/' },
  { label: 'Sales: Product Item', path: '/public/v1/sales/product_item/' },
  { label: 'Locations', path: '/public/v1/locations/' },
  { label: 'Areas', path: '/public/v1/areas/' },
  { label: 'Sales: Order Type', path: '/public/v1/sales/order_type/' },
  { label: 'Sales: Revenue Center', path: '/public/v1/sales/revenue_center/' },
  { label: 'Categorical: Product Item', path: '/public/v1/sales/categorical/product_item/' },
  { label: 'Categorical: Order Type', path: '/public/v1/sales/categorical/order_type/' },
];

function readJson(filePath: string): AnyObject {
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw);
}

function resolveRef(doc: AnyObject, ref: string): AnyObject | null {
  // simple resolver for #/components/schemas/...
  if (!ref.startsWith('#/')) return null;
  const parts = ref.replace(/^#\//, '').split('/');
  let cur: any = doc;
  for (const p of parts) {
    if (cur && Object.prototype.hasOwnProperty.call(cur, p)) {
      cur = cur[p];
    } else {
      return null;
    }
  }
  return cur;
}

function extractResponseFields(doc: AnyObject, op: AnyObject): string[] {
  const res = op?.responses?.['200']?.content?.['application/json']?.schema;
  if (!res) return [];
  const collectProps = (schema: AnyObject): string[] => {
    if (!schema) return [];
    if (schema.$ref) return collectProps(resolveRef(doc, schema.$ref) || {});
    if (schema.type === 'object' && schema.properties) {
      // If paginated, try results.items
      if (schema.properties.results) {
        const items = schema.properties.results.items;
        if (items) return collectProps(items);
      }
      return Object.keys(schema.properties);
    }
    if (schema.type === 'array' && schema.items) {
      return collectProps(schema.items);
    }
    return [];
  };
  const fields = collectProps(res);
  // Dedup and limit for brevity
  return Array.from(new Set(fields)).slice(0, 50);
}

function extractParameters(op: AnyObject): Array<{ name: string; in: string; type?: string; description?: string }> {
  const params = op?.parameters || [];
  return params.map((p: any) => ({
    name: p.name,
    in: p.in,
    type: p.schema?.type,
    description: p.description,
  }));
}

function buildMarkdown(doc: AnyObject): string {
  const lines: string[] = [];
  lines.push('## Tenzo Capability Map');
  lines.push('');
  lines.push('This document summarizes key endpoints, their query parameters, and primary response fields.');
  lines.push('');
  for (const target of TARGET_ENDPOINTS) {
    const pathItem = doc.paths?.[target.path];
    const op = pathItem?.get || pathItem?.[target.method || 'get'];
    if (!op) continue;
    lines.push(`### ${target.label}`);
    lines.push('');
    lines.push('- Path: `' + target.path + '`');
    lines.push(`- OperationId: ${op.operationId || 'n/a'}`);
    const params = extractParameters(op);
    if (params.length > 0) {
      lines.push('');
      lines.push('| Param | In | Type | Description |');
      lines.push('|---|---|---|---|');
      for (const p of params) {
        const desc = (p.description || '').replace(/\n/g, ' ').replace(/\|/g, '\\|');
        lines.push(`| ${p.name} | ${p.in} | ${p.type || ''} | ${desc} |`);
      }
    }
    const fields = extractResponseFields(doc, op);
    if (fields.length > 0) {
      lines.push('');
      lines.push('Response fields (top-level or per-row):');
      lines.push('');
      for (const f of fields) lines.push(`- ${f}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

function main() {
  const doc = readJson(OPENAPI_PATH);
  const md = buildMarkdown(doc);
  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, md, 'utf8');
  console.log(`Wrote capability map to ${OUTPUT_PATH}`);
}

main();


