import { useEffect, useRef, useState } from 'react'
import './App.css'
import { checkApiHealth, uploadCsv, getAnalytics, getImports } from './services/api'
import MonthlyChart from './components/MonthlyChart'


function App() {const [apiStatus, setApiStatus] = useState('Verificando conexão...')

useEffect(() => {
  checkApiHealth()
    .then(() => {
      setApiStatus('API conectada!')
    })
    .catch(() => {
      setApiStatus('Não foi possível conectar à API.')
    })
}, [])


useEffect(() => {
  getImports()
    .then((result) => {
      setImports(result.items ?? [])
    })
    .catch(() => {
      setImportsError('Não foi possível carregar o histórico.')
    })
}, [])



const [selectedFile, setSelectedFile] = useState<File | null>(null)

const [isUploading, setIsUploading] = useState(false)


const [analytics, setAnalytics] = useState<any>(null)
const [analyticsError, setAnalyticsError] = useState('')


const [imports, setImports] = useState<any[]>([]) //guarda lista de arquivos importados
const [importsError, setImportsError] = useState('')


const [viewingImportId, setViewingImportId] = useState<string | null>(null)





const [uploadResult, setUploadResult] = useState<{
  totalRecords: number
  validRecords: number
  rejectedRecords: number
} | null>(null)

const [uploadError, setUploadError] = useState('')



async function handleUpload() {
  if (!selectedFile) {
    setUploadError('Selecione um arquivo CSV primeiro.')
    return
  }

  setIsUploading(true)
  setUploadError('')
  setUploadResult(null)
  setAnalytics(null)
  setAnalyticsError('')

  try {
    const result = await uploadCsv(selectedFile)

    setUploadResult(result)

try {
  const history = await getImports()
  setImports(history.items ?? [])
} catch {
  setImportsError('Não foi possível atualizar o histórico.')
}

    setSelectedFile(null)

    try {
      const stats = await getAnalytics(result.id)

      setAnalytics(stats)
    } catch {
      setAnalyticsError(
        'O arquivo foi importado, mas não foi possível carregar as estatísticas.',
      )
    }
  } catch {
    setUploadError(
      'Não foi possível importar o arquivo. Verifique se ele está no formato correto.',
    )
  } finally {
    setIsUploading(false)
  }
}



async function handleViewImport(importId: string) {
  setViewingImportId(importId)
  setAnalytics(null)
  setAnalyticsError('')

  try {
    const stats = await getAnalytics(importId)
    setAnalytics(stats)
  } catch {
    setAnalyticsError(
      'Não foi possível carregar as estatísticas dessa importação.',
    )
  } finally {
    setViewingImportId(null)
  }
}




  return (
    <main className="page">
      <header className="navbar">
        <a href="/" className="brand">
          NETFLIX <span>WRAPPED</span>
        </a>

        <span className="project-label">Projeto acadêmico</span>
      </header>


      <p>{apiStatus}</p>

      <section className="hero">
        <div className="hero-content">
          <p className="eyebrow">SUA RETROSPECTIVA NETFLIX</p>

          <h1>
            Um ano de histórias.
            <br />
            <span>Uma retrospectiva.</span>
          </h1>

          <p className="description">
            Descubra o que você assistiu, quais séries marcaram
            seus meses e como foi seu ano na Netflix.
          </p>

          <a href="#sobre" className="primary-button">
            Conheça o projeto
          </a>
        </div>

        <div className="hero-card">
          <span className="card-number">01</span>

          <div className="card-content">
            <p>SEU ANO EM SÉRIES</p>
            <h2>Uma história feita por você.</h2>
          </div>

          <div className="card-decoration">N</div>
        </div>
      </section>


    
<section className="import-section" id="importar">
  <p className="eyebrow">COMECE SUA RETROSPECTIVA</p>

  <h2>Importe seu histórico</h2>

  <p className="import-description">
    Selecione o arquivo CSV do seu histórico de visualizações da Netflix.
  </p>

  <div className="upload-box">
    <input
      type="file"
      accept=".csv,text/csv"
      onChange={(event) => {
        const file = event.target.files?.[0] ?? null
        setSelectedFile(file)
        setUploadError('')
        setUploadResult(null)
      }}
    />

    {selectedFile && (
      <p className="file-name">
        Arquivo selecionado: {selectedFile.name}
      </p>
    )}

    <button
      type="button"
      className="primary-button"
      onClick={handleUpload}
      disabled={!selectedFile || isUploading}
    >
      {isUploading ? 'Importando...' : 'Importar histórico'}
    </button>

    {uploadError && (
      <p className="upload-error">{uploadError}</p>
    )}

    {uploadResult && (
      <div className="upload-result">
        <h3>Importação concluída!</h3>
        <p>Total de registros: {uploadResult.totalRecords}</p>
        <p>Registros válidos: {uploadResult.validRecords}</p>
        <p>Registros rejeitados: {uploadResult.rejectedRecords}</p>
      </div>
    )}
  </div>
</section>


<section className="imports-history">
  <h2>Importações anteriores</h2>

  {importsError && (
    <p className="error-message">{importsError}</p>
  )}

  {!importsError && imports.length === 0 && (
    <p>Nenhum arquivo importado ainda.</p>
  )}

  {imports.map((item: any) => (
    <div className="import-item" key={item.id}>
      <div>
        <strong>{item.fileName}</strong>
        <p>{item.totalRecords} registros</p>
      </div>

<button
  className="history-button"
  onClick={() => handleViewImport(item.id)}
  disabled={viewingImportId !== null}
>
  {viewingImportId === item.id
    ? 'Carregando...'
    : 'Ver retrospectiva'}
</button>

    </div>
  ))}
</section>


{analyticsError && (
  <p className="error-message">
    {analyticsError}
  </p>
)}



{analytics && (
 <section className="dashboard" id="retrospectiva">
    <p className="eyebrow">SUA RETROSPECTIVA</p>
    <h2>Seu ano em números</h2>

    <div className="stats-grid">
      <div className="stat-card">
        <p>EPISÓDIOS ASSISTIDOS</p>
        <h3>{analytics.totalEpisodes}</h3>
      </div>

      <div className="stat-card">
        <p>SÉRIES DIFERENTES</p>
        <h3>{analytics.ranking.length}</h3>
      </div>
    </div>

    <div className="ranking">
      <h3>Séries mais assistidas</h3>

      {analytics.ranking.map((serie: any, index: number) => (
        <div className="ranking-item" key={serie.title}>
          <span>{index + 1}.</span>
          <span>{serie.title}</span>
          <strong>{serie.episodeCount} episódios</strong>
        </div>
      ))}
    </div>

    {analytics.monthlyActivity.length > 0 && (
  <MonthlyChart data={analytics.monthlyActivity} />
)}


{analytics.monthlyLeaders.length > 0 && (
  <div className="monthly-leaders">
    <h3>Série destaque de cada mês</h3>

    {analytics.monthlyLeaders.map((leader: any) => (
      <div className="leader-item" key={leader.month}>
        <span>{leader.month}</span>
        <div>
          <strong>{leader.title}</strong>
          <p>{leader.episodeCount} episódios</p>
        </div>
      </div>
    ))}
  </div>
)}


{analytics.favoriteWeekday && (
  <div className="favorite-weekday">
    <p className="eyebrow">SEU HÁBITO DE ASSISTIR</p>
    <h3>Seu dia favorito</h3>

    <div className="weekday-highlight">
      <span>{analytics.favoriteWeekday.label}</span>
      <strong>
        {analytics.favoriteWeekday.episodeCount} episódios
      </strong>
    </div>
  </div>
)}


    {analyticsError && (
      <p className="upload-error">{analyticsError}</p>
    )}
  </section>
)}


      <section id="sobre" className="about">
        <p className="eyebrow">SOBRE O PROJETO</p>

        <h2>Seus dados. Suas histórias.</h2>

        <p>
          O Netflix Wrapped transforma seu histórico de
          visualizações em informações e estatísticas sobre
          seus hábitos de assistir.
        </p>
      </section>

      <footer className="footer">
        <p>Netflix Wrapped · Engenharia de Dados</p>
      </footer>
    </main>
  )
}

export default App
