import fs from 'node:fs';
import path from 'node:path';
import util from 'node:util';

const MAX_LOG_BYTES = 5 * 1024 * 1024;

export type ProductionLogger = {
  writeRendererLog: (level: string, message: string, source?: string, lineNumber?: number) => void;
  close: () => void;
};

export function rotateLogIfNeeded(filePath: string, maxBytes: number = MAX_LOG_BYTES): void {
  try {
    if (!fs.existsSync(filePath)) return;
    const stats = fs.statSync(filePath);
    if (stats.size < maxBytes) return;

    const backupPath = `${filePath}.old`;
    if (fs.existsSync(backupPath)) {
      fs.rmSync(backupPath, { force: true });
    }
    fs.renameSync(filePath, backupPath);
  } catch (error) {
    process.stderr.write(`Failed to rotate log file ${filePath}: ${String(error)}\n`);
  }
}

function formatLine(level: string, args: unknown[]): string {
  const timestamp = new Date().toISOString();
  const message = util.format(...args);
  return `[${timestamp}] [${level.toUpperCase()}] ${message}\n`;
}

export function initProductionLogging(logsDir: string): ProductionLogger {
  fs.mkdirSync(logsDir, { recursive: true });

  const mainLogPath = path.join(logsDir, 'main.log');
  const rendererLogPath = path.join(logsDir, 'renderer.log');

  rotateLogIfNeeded(mainLogPath);
  rotateLogIfNeeded(rendererLogPath);

  const mainStream = fs.createWriteStream(mainLogPath, { flags: 'a' });
  const rendererStream = fs.createWriteStream(rendererLogPath, { flags: 'a' });

  const originalLog = console.log.bind(console);
  const originalInfo = console.info.bind(console);
  const originalWarn = console.warn.bind(console);
  const originalError = console.error.bind(console);

  const writeMain = (level: string, args: unknown[]): void => {
    if (!mainStream.destroyed) {
      mainStream.write(formatLine(level, args));
    }
  };

  console.log = (...args: unknown[]) => {
    writeMain('INFO', args);
    originalLog(...args);
  };
  console.info = (...args: unknown[]) => {
    writeMain('INFO', args);
    originalInfo(...args);
  };
  console.warn = (...args: unknown[]) => {
    writeMain('WARN', args);
    originalWarn(...args);
  };
  console.error = (...args: unknown[]) => {
    writeMain('ERROR', args);
    originalError(...args);
  };

  process.on('uncaughtException', (error) => {
    writeMain('FATAL', ['Uncaught exception:', error]);
  });

  process.on('unhandledRejection', (reason) => {
    writeMain('ERROR', ['Unhandled promise rejection:', reason]);
  });

  mainStream.write(
    formatLine('INFO', [`--- Renaissance main started (pid ${process.pid}) ---`])
  );

  return {
    writeRendererLog(level: string, message: string, source?: string, lineNumber?: number): void {
      if (rendererStream.destroyed) return;
      const location =
        source && lineNumber !== undefined
          ? ` (${source}:${lineNumber})`
          : source
            ? ` (${source})`
            : '';
      rendererStream.write(formatLine(level, [`${message}${location}`]));
    },
    close(): void {
      if (!mainStream.destroyed) {
        mainStream.end();
      }
      if (!rendererStream.destroyed) {
        rendererStream.end();
      }
    }
  };
}

export function openServerLogFd(logsDir: string): number {
  fs.mkdirSync(logsDir, { recursive: true });
  const serverLogPath = path.join(logsDir, 'server.log');
  rotateLogIfNeeded(serverLogPath);
  const fd = fs.openSync(serverLogPath, 'a');
  fs.writeSync(
    fd,
    formatLine('INFO', ['--- Spawning packaged local server ---'])
  );
  return fd;
}
