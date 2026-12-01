import fs from 'node:fs';
import path from 'node:path';

/**
 * Retorna o código-fonte combinado do App Shell (index.html + módulos de UI em src/ui/)
 * para validações estruturais e de segurança nos testes unitários.
 */
export function readAppFrontendSource() {
    const indexPath = path.resolve('index.html');
    const uiDir = path.resolve('src/ui');
    const parts = [fs.readFileSync(indexPath, 'utf8')];
    if (fs.existsSync(uiDir)) {
        for (const file of fs.readdirSync(uiDir).sort()) {
            if (file.endsWith('.js')) {
                parts.push(fs.readFileSync(path.join(uiDir, file), 'utf8'));
            }
        }
    }
    return parts.join('\n');
}
