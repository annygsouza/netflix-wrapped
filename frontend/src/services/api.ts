
const API_URL = import.meta.env.VITE_API_URL

export async function checkApiHealth() {
  const response = await fetch(`${API_URL}/health`)

  if (!response.ok) {
    throw new Error('Não foi possível conectar à API.')
  }

  return response.json()
}
export async function uploadCsv(file: File) {
  const formData = new FormData()

  formData.append('file', file)

  const response = await fetch(`${API_URL}/api/imports`, {
    method: 'POST',
    body: formData,
  })

  if (!response.ok) {
    throw new Error('Não foi possível importar o arquivo.')
  }

  return response.json()
}

export async function getAnalytics(importId: string) {
  const response = await fetch(
    `${API_URL}/api/analytics?importId=${importId}`,
  )

  if (!response.ok) {
    throw new Error('Não foi possível buscar as estatísticas.')
  }

  return response.json()
}

export async function getImports() {
  const response = await fetch(`${API_URL}/api/imports`)

  if (!response.ok) {
    throw new Error('Não foi possível buscar o histórico.')
  }

  return response.json()
}
