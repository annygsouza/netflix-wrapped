
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from 'chart.js'

import { Bar } from 'react-chartjs-2'

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
)

type MonthlyActivity = {
  month: string
  episodeCount: number
}

type MonthlyChartProps = {
  data: MonthlyActivity[]
}

function MonthlyChart({ data }: MonthlyChartProps) {
  const chartData = {
    labels: data.map((item) => item.month),
    datasets: [
      {
        label: 'Episódios assistidos',
        data: data.map((item) => item.episodeCount),
        backgroundColor: '#e50914',
        borderRadius: 6,
      },
    ],
  }

  const options = {
    responsive: true,
    plugins: {
      legend: {
        display: false,
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          precision: 0,
        },
      },
    },
  }

  return (
    <div className="monthly-chart">
      <h3>Atividade por mês</h3>
      <Bar data={chartData} options={options} />
    </div>
  )
}

export default MonthlyChart
