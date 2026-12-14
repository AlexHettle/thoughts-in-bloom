const { DatabaseSync } = require('node:sqlite')

// Commit pond metadata and changed boards together. Unedited image data stays on disk.
function openGarden(path) {
  const db = new DatabaseSync(path)
  db.exec(`
    PRAGMA journal_mode=WAL;
    PRAGMA synchronous=FULL;
    CREATE TABLE IF NOT EXISTS garden (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `)
  const read = db.prepare('SELECT key, value FROM garden')
  const write = db.prepare('INSERT OR REPLACE INTO garden (key, value) VALUES (?, ?)')
  const remove = db.prepare('DELETE FROM garden WHERE key = ?')
  return {
    load() {
      const snapshot = Object.fromEntries(read.all().map(({key, value}) => [key, JSON.parse(value)]))
      if (!snapshot.state) return null
      const { state, ...boards } = snapshot
      return { ...state, ideas: state.ideas.map(idea => {
        if (!Object.hasOwn(boards, idea.id)) throw new Error('Missing idea board')
        return { ...idea, items: boards[idea.id] }
      }) }
    },
    save({state, boards, deleted}) {
      db.exec('BEGIN IMMEDIATE')
      try {
        for (const id of deleted) remove.run(id)
        for (const [id, items] of boards) write.run(id, JSON.stringify(items))
        write.run('state', JSON.stringify(state))
        db.exec('COMMIT')
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    },
    close: () => db.close(),
  }
}
module.exports = { openGarden }
