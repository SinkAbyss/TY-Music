const fs = require('node:fs')
const { version } = require('../package.json')
if (!/^\d+\.\d+\.\d+(?:-beta\.[1-9]\d*)?$/.test(version) || process.argv[2] !== 'v' + version) {
  throw new Error('Expected v' + version)
}
const sections = fs.readFileSync('CHANGELOG.md', 'utf8').split(/^## /m)
const section = sections.find(s => s.split('\n')[0].trim() === version)
const notes = section?.split('\n').slice(1).join('\n').split('\n---')[0].trim()
if (!notes) throw new Error('Missing changelog entry')
console.log(notes)
