// Keep source directories and the raw 32-byte key outside the public checkout.
// Run with a trusted source directory containing catalog.json and a key file.
import { createCipheriv, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const root = process.argv[2];
const key = readFileSync(join(root, 'key'));
function pack(id, content) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, nonce);
  cipher.setAAD(Buffer.from(id));
  const ciphertext = Buffer.concat([cipher.update(content), cipher.final()]);
  writeFileSync('public/packages/' + id + '.bin', Buffer.concat([nonce, ciphertext, cipher.getAuthTag()]));
}

const catalog = JSON.parse(readFileSync(join(root, 'catalog.json'), 'utf8'));
for (const item of catalog) {
  const { source } = item;
  if (!source) continue;
  const dir = join(root,source);
  const read = file => readFileSync(join(dir,file), 'utf8');
  const embed = text => text.replace(/(?<!\/)vendor\//g, '/vendor/')
    .replace(/[\w-]+\.png/g, file => 'data:image/png;base64,' + readFileSync(join(dir,file)).toString('base64'));
  const html = read('index.html')
    .replace(/<link rel="icon"[^>]*>/g,'')
    .replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_,file) => '<style>'+embed(read(file))+'</style>')
    .replace(/<script([^>]*)src="([^"]+)"([^>]*)>/g, (_,before,file,after) => {
      const url = file.startsWith('vendor/') ? '/'+file :
        'data:text/javascript;base64,' + Buffer.from(embed(read(file))).toString('base64');
      return '<script'+before+'src="'+url+'"'+after+'>';
    })
    .replace('href="/apps/"','target="_top" href="/apps/"');
  pack(item.href.split('/').pop(),html);
  delete item.source;
}
pack('catalog',JSON.stringify(catalog));
