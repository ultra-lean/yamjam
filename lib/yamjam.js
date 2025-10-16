import { readFile } from 'fs/promises';
import { resolve, dirname } from 'path';
import LeanYam from '@ultra-lean-code/yam';

class YamJam {
    static async load(filePath, options = {}) {
        const absolutePath = resolve(filePath);

        const extMatch = absolutePath.match(/(\.[^.]+)$/);
        const currentExtension = extMatch ? extMatch[1] : '.yaml';

        const context = {
            extendsKeyword: options.extendsKeyword || 'extends',
            visited: options._visited || new Set(),
            extension: currentExtension,
            baseDir: dirname(absolutePath)
        };

        if (context.visited.has(absolutePath)) {
            throw new Error(`Circular dependency detected: ${absolutePath}`);
        }
        context.visited.add(absolutePath);

        const content = await readFile(absolutePath, 'utf-8');
        const parsed = LeanYam.parse(content);

        const result = await this.#processExtends(parsed, context);

        return result;
    }

    static async #processExtends(data, context) {
        if (!data || typeof data !== 'object' || Array.isArray(data)) {
            return data;
        }

        if (!context.rootData) {
            context.rootData = data;
        }

        if (data[context.extendsKeyword]) {
            const extendsSpec = data[context.extendsKeyword];
            const baseData = await this.#loadExtends(extendsSpec, context);

            const { [context.extendsKeyword]: _, ...dataWithoutExtends } = data;

            data = this.#deepMerge(baseData, dataWithoutExtends);
        }

        const result = {};
        for (const key in data) {
            result[key] = await this.#processExtends(data[key], context);
        }

        return result;
    }

    static async #loadExtends(extendsSpec, context) {
        let filePath, jsonPath;

        if (extendsSpec.startsWith('$')) {
            jsonPath = extendsSpec.substring(1);
            return this.#applyJsonPath(context.rootData, jsonPath);
        }

        const dollarIndex = extendsSpec.indexOf('$');
        if (dollarIndex >= 0) {
            filePath = extendsSpec.substring(0, dollarIndex);
            jsonPath = extendsSpec.substring(dollarIndex + 1);
        } else {
            filePath = extendsSpec;
            jsonPath = null;
        }

        if (!/\.[^./\\]+$/.test(filePath)) {
            filePath += context.extension;
        }

        let absolutePath;
        if (filePath.startsWith('/')) {
            absolutePath = filePath;
        } else {
            absolutePath = resolve(context.baseDir, filePath);
        }

        let data = await this.load(absolutePath, {
            extendsKeyword: context.extendsKeyword
        });

        if (jsonPath) {
            data = this.#applyJsonPath(data, jsonPath);
        }

        return data;
    }

    static #applyJsonPath(data, path) {
        if (!path) return data;

        const parts = path.split('.');
        let current = data;

        for (const part of parts) {
            if (current === null || current === undefined) {
                throw new Error(`Cannot read property '${part}' of ${current} in path '${path}'`);
            }
            current = current[part];
        }

        return current;
    }

    static #deepMerge(a, b) {
        if (!a || typeof a !== 'object') return b;
        if (!b || typeof b !== 'object') return a;

        if (Array.isArray(b)) {
            return b;
        }

        const result = { ...a };

        for (const key in b) {
            if (b[key] && typeof b[key] === 'object' && !Array.isArray(b[key]) &&
                a[key] && typeof a[key] === 'object' && !Array.isArray(a[key])) {
                result[key] = this.#deepMerge(a[key], b[key]);
            } else {
                result[key] = b[key];
            }
        }

        return result;
    }
}

export default YamJam;
