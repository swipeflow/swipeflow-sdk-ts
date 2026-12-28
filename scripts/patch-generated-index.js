const fs = require('fs');
const path = require('path');

/**
 * Patch the generated index.ts to include ApiRequestOptions export
 * This script runs after API generation to ensure the export persists
 */
function patchGeneratedIndex() {
  const indexPath = path.join(__dirname, '../src/generated/index.ts');
  
  if (!fs.existsSync(indexPath)) {
    console.log('❌ Generated index.ts not found');
    return;
  }
  
  let content = fs.readFileSync(indexPath, 'utf8');
  
  // Check if ApiRequestOptions export already exists
  if (content.includes("export type { ApiRequestOptions }")) {
    console.log('✅ ApiRequestOptions export already exists');
    return;
  }
  
  // Add the export after ApiError export
  content = content.replace(
    "export { ApiError } from './core/ApiError';",
    "export { ApiError } from './core/ApiError';\nexport type { ApiRequestOptions } from './core/ApiRequestOptions';"
  );
  
  fs.writeFileSync(indexPath, content);
  console.log('✅ Added ApiRequestOptions export to generated index.ts');
}

/**
 * Path parameters stay inside their own segment. The generated default, `encodeURI`, leaves `/`, `?`
 * and `#` alone and HTTP clients collapse `..`, so deleting the media `../projects/<id>` would
 * delete a project.
 */
function patchPathEncoder() {
  const requestPath = path.join(__dirname, '../src/generated/core/request.ts');
  const original = 'const encoder = config.ENCODE_PATH || encodeURI;';
  const patched = 'const encoder = config.ENCODE_PATH || encodePathSegment;';

  let content = fs.readFileSync(requestPath, 'utf8');
  if (content.includes(patched)) return;
  if (!content.includes(original)) {
    throw new Error('request.ts changed: the path encoder could not be patched');
  }

  content = content
    .replace(original, patched)
    .replace(
      'const getUrl = ',
      `const encodePathSegment = (value: string): string => {
    if (value === '' || value === '.' || value === '..') {
        throw new Error(\`Invalid path parameter: "\${value}"\`);
    }
    return encodeURIComponent(value);
};

const getUrl = `
    );
  fs.writeFileSync(requestPath, content);
  console.log('✅ Path parameters are encoded as single segments');
}

patchGeneratedIndex();
patchPathEncoder();
