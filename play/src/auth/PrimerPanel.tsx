import { useEffect, useState } from 'react'
import { api } from './api'

type PrimerFile = { id: string; name: string; mime: string }

const MAX_BYTES = 500 * 1024 * 1024

export function PrimerPanel({ canAdd }: { canAdd: boolean }) {
  const [files, setFiles] = useState<PrimerFile[]>([])
  const [message, setMessage] = useState('')

  async function reload() {
    const result = await api('/api/primer')
    const payload = result as { files?: PrimerFile[]; error?: string }
    if (payload.files) setFiles(payload.files)
    else setMessage('Букварь не открылся.')
  }

  useEffect(() => {
    void reload()
  }, [])

  async function addFile(file: File | undefined) {
    if (!file) return
    if (file.size > MAX_BYTES) {
      setMessage('Файл больше 500 МБ.')
      return
    }
    const response = await fetch('/api/manage/primer', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'content-type': file.type || 'application/octet-stream',
        'idempotency-key': crypto.randomUUID(),
        'x-primer-name': encodeURIComponent(file.name),
      },
      body: file,
    })
    const result = (await response.json()) as { error?: string }
    setMessage(result.error ? 'Файл не сохранился. Можно файл до 500 МБ.' : 'Материал добавлен.')
    await reload()
  }

  return (
    <section data-screen="primer">
      <h2>Рабочий букварь</h2>
      {canAdd ? (
        <label>
          Добавить файл с телефона
          <input
            type="file"
            onChange={(event) => {
              void addFile(event.target.files?.[0])
              event.target.value = ''
            }}
          />
        </label>
      ) : <p>Здесь учебные материалы. Их добавляет владелец или управляющий.</p>}
      {message ? <p>{message}</p> : null}
      {files.length === 0 ? <p>Материалов пока нет.</p> : null}
      <ul className="staff-list">
        {files.map((file) => (
          <li key={file.id}>
            <a href={`/api/primer/${file.id}`} target="_blank" rel="noreferrer">{file.name}</a>
          </li>
        ))}
      </ul>
    </section>
  )
}
