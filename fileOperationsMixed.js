const fs = require('fs');
const path = require('path');

class FileManagerMixed {
  constructor(baseDir = './data-mixed') {
    this.baseDir = baseDir;
    if (!fs.existsSync(baseDir)) {
      fs.mkdirSync(baseDir, { recursive: true });
    }
  }

  _run(task, callback) {
    const promise = task().then(
      (value) => {
        if (callback) callback(null, value);
        return value;
      },
      (err) => {
        if (callback) {
          callback(err, null);
          return;
        }
        throw err;
      }
    );
    if (!callback) return promise;
  }

  createFile(filename, content, callback) {
    const filePath = path.join(this.baseDir, filename);
    return this._run(async () => {
      await fs.promises.writeFile(filePath, content, 'utf8');
      return filePath;
    }, callback);
  }

  readFile(filename, callback) {
    const filePath = path.join(this.baseDir, filename);
    return this._run(async () => await fs.promises.readFile(filePath, 'utf8'), callback);
  }

  deleteFile(filename, callback) {
    const filePath = path.join(this.baseDir, filename);
    return this._run(async () => {
      await fs.promises.unlink(filePath);
      return true;
    }, callback);
  }

  listFiles(callback) {
    return this._run(async () => await fs.promises.readdir(this.baseDir), callback);
  }
}

module.exports = FileManagerMixed;
