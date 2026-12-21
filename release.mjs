// Publish only the checked dist/ files. Use an isolated Git index to avoid
// switching branches, modifying the user's files or force-pushing main.
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readdirSync, rmSync, statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const git = (...args) => execFileSync('git', args, {encoding:'utf8'}).trim();
if (git('branch','--show-current') !== 'source' || git('status','--porcelain')) {
  throw Error('Run this from a clean source branch.');
}
git('fetch','origin','source','main');
const source = git('rev-parse','HEAD');
if (source !== git('rev-parse','origin/source')) throw Error('Sync source with origin first.');
const main = git('rev-parse','origin/main');
const base = git('log','-1','--format=%(trailers:key=Source,valueonly)',main);
if (!base || git('merge-base',base,source) !== base) {
  throw Error('Review the new changes on main before publishing.');
}
const dir = mkdtempSync(join(tmpdir(),'kiet-release-'));
try {
  process.env.GIT_INDEX_FILE = join(dir,'index');
  git('read-tree','--empty');
  for (const rel of readdirSync('dist',{recursive:true})) {
    const file = join('dist',rel);
    if (!statSync(file).isFile()) continue;
    const blob = git('hash-object','-w','--no-filters',file);
    git('update-index','--add','--cacheinfo','100644',blob,rel.replaceAll('\\','/'));
  }
  const tree = git('write-tree');
  if (tree === git('rev-parse',main+'^{tree}')) {
    console.log('The published files are already up to date.');
  } else {
    const commit = git('commit-tree',tree,'-p',main,'-m','Publish optimized portfolio','-m','Source: '+source);
    git('push','origin',commit+':refs/heads/main');
    console.log('Published to main at',commit);
  }
} finally {
  rmSync(dir,{recursive:true,force:true});
}
