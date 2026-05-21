import fs from 'fs';
import { fileURLToPath } from 'url';

const fileContent = fs.readFileSync('./frontend/src/lib/parseResult.ts', 'utf8');

// extract inlineFormat
const match = fileContent.match(/function inlineFormat\([\s\S]*?\n\}/);
if (match) {
  let code = match[0].replace('function inlineFormat(text: string): string {', 'global.inlineFormat = function(text) {');
  eval(code);
  const testStr = 'This is a [S|rasa|Aesthetic Emotion|The essence of aesthetic experience] and a [E|fundamental|basic principle] test.';
  console.log(global.inlineFormat(testStr));
}
