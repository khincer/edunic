import { readdirSync, readFileSync } from 'node:fs';

// A hosted database cannot be proven synthetic, so no deployment file may load
// or reset demo data. Paths resolve from the workspace root (jest rootDir).
const DEMO_COMMAND = /db:seed|db:reset|seed\.ts|reset-db/;

const manifests = [
  ...readdirSync('.').filter((name) => /^railway.*\.json$/.test(name)),
  'Dockerfile',
  ...readdirSync('docker')
    .filter((name) => name.endsWith('.dockerfile'))
    .map((name) => `docker/${name}`),
  'docker-compose.yml',
];

const scripts = (
  JSON.parse(readFileSync('package.json', 'utf8')) as {
    scripts: Record<string, string>;
  }
).scripts;

describe('deployment manifests never touch demo data', () => {
  it('finds every manifest', () => {
    expect(manifests).toEqual(
      expect.arrayContaining([
        'railway.json',
        'railway.api.json',
        'railway.demo-api.json',
        'docker/api.dockerfile',
        'docker/worker.dockerfile',
      ])
    );
  });

  it.each(manifests)('%s runs no demo command', (path) => {
    const content = readFileSync(path, 'utf8');
    expect(content).not.toMatch(DEMO_COMMAND);

    // Nor through an npm script.
    for (const [, name] of content.matchAll(/npm run ([\w:-]+)/g)) {
      expect(scripts[name]).toBeDefined();
      expect(scripts[name]).not.toMatch(DEMO_COMMAND);
    }
  });
});
