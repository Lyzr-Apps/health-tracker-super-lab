import React, { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import {
  Droplet,
  Bed,
  Footprints,
  Smile,
  Send,
  Menu,
  X,
  Loader2,
  TrendingUp,
  Calendar,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { callAIAgent } from '@/utils/aiAgent'

// Health Tracker Agent ID
const AGENT_ID = '695e5cf31e6c0a559552a22e'

// Types
interface HealthMetrics {
  sleep: number
  water: number
  exercise: number
  mood: number
}

interface DailyEntry {
  date: string
  metrics: HealthMetrics
}

interface ChatMessage {
  id: string
  type: 'user' | 'agent'
  content: string
  timestamp: string
}

interface AgentResponse {
  status: string
  result?: {
    response: string
    action_taken?: string
    data?: any
    suggestions?: string[]
  }
  metadata?: {
    agent_name: string
    timestamp: string
  }
}

// Mock data for demonstration
const generateMockEntries = (): DailyEntry[] => {
  const entries: DailyEntry[] = []
  const today = new Date()

  for (let i = 9; i >= 0; i--) {
    const date = new Date(today)
    date.setDate(date.getDate() - i)
    entries.push({
      date: date.toISOString().split('T')[0],
      metrics: {
        sleep: Math.floor(Math.random() * 4) + 6,
        water: Math.floor(Math.random() * 4) + 6,
        exercise: Math.floor(Math.random() * 60) + 15,
        mood: Math.floor(Math.random() * 5) + 3,
      },
    })
  }

  return entries
}

const getTodayMetrics = (): HealthMetrics => {
  return {
    sleep: 7,
    water: 6,
    exercise: 30,
    mood: 4,
  }
}

// MetricCard Component
function MetricCard({
  icon: Icon,
  label,
  value,
  unit,
  color,
}: {
  icon: React.ReactNode
  label: string
  value: number
  unit: string
  color: string
}) {
  const percentage = (value / (label === 'Sleep' ? 8 : label === 'Water' ? 8 : label === 'Exercise' ? 60 : 5)) * 100

  return (
    <Card className={`${color} border-0 text-white`}>
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-3">
          <div className="text-3xl">{Icon}</div>
          <div className="text-right">
            <div className="text-2xl font-bold">{value}</div>
            <div className="text-sm opacity-90">{unit}</div>
          </div>
        </div>
        <div className="text-sm font-medium mb-3">{label}</div>
        <div className="w-full bg-white bg-opacity-30 rounded-full h-2 overflow-hidden">
          <div
            className="bg-white h-full transition-all duration-300"
            style={{ width: `${Math.min(percentage, 100)}%` }}
          />
        </div>
      </CardContent>
    </Card>
  )
}

// ChatBubble Component
function ChatBubble({ message }: { message: ChatMessage }) {
  const isUser = message.type === 'user'

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      <div
        className={`max-w-xs lg:max-w-md px-4 py-3 rounded-lg ${
          isUser ? 'bg-blue-500 text-white rounded-br-none' : 'bg-white border border-gray-200 text-gray-800 rounded-bl-none'
        }`}
      >
        <p className="text-sm break-words">{message.content}</p>
        <p className={`text-xs mt-1 ${isUser ? 'text-blue-100' : 'text-gray-500'}`}>{new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
      </div>
    </div>
  )
}

// TrendChart Component
function TrendChart({ data, label, metric }: { data: DailyEntry[]; label: string; metric: keyof HealthMetrics }) {
  const values = data.map((entry) => entry.metrics[metric])
  const maxValue = Math.max(...values, 1)
  const minValue = Math.min(...values, 0)
  const range = maxValue - minValue || 1

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-emerald-500" />
          {label} Trend
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-32 flex items-end justify-between gap-1">
          {values.map((value, idx) => (
            <div
              key={idx}
              className="flex-1 bg-gradient-to-t from-emerald-400 to-emerald-500 rounded-t hover:from-emerald-500 hover:to-emerald-600 transition-all"
              style={{
                height: `${((value - minValue) / range) * 100 + 10}%`,
              }}
              title={`${data[idx].date}: ${value}`}
            />
          ))}
        </div>
        <div className="mt-3 text-center text-sm text-gray-600">
          Avg: {(values.reduce((a, b) => a + b, 0) / values.length).toFixed(1)} {label === 'Sleep' ? 'hrs' : label === 'Water' ? 'glasses' : 'min'}
        </div>
      </CardContent>
    </Card>
  )
}

// DateFilter Component
function DateFilter({
  filter,
  onFilterChange,
}: {
  filter: 'week' | 'month' | 'all'
  onFilterChange: (filter: 'week' | 'month' | 'all') => void
}) {
  return (
    <div className="flex gap-2 mb-6">
      {(['week', 'month', 'all'] as const).map((f) => (
        <Button
          key={f}
          onClick={() => onFilterChange(f)}
          variant={filter === f ? 'default' : 'outline'}
          size="sm"
          className={filter === f ? 'bg-emerald-500 hover:bg-emerald-600' : ''}
        >
          <Calendar className="h-4 w-4 mr-2" />
          {f === 'week' ? 'Week' : f === 'month' ? 'Month' : 'All Time'}
        </Button>
      ))}
    </div>
  )
}

// Main App Component
export default function Home() {
  // State management
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      type: 'agent',
      content: "Welcome to HealthTrack! I'm your personal health assistant. Tell me about your health today - whether it's your sleep, water intake, exercise, or mood. I'm here to help you track and improve your wellness!",
      timestamp: new Date().toISOString(),
    },
  ])
  const [inputValue, setInputValue] = useState('')
  const [loading, setLoading] = useState(false)
  const [entries, setEntries] = useState<DailyEntry[]>(generateMockEntries())
  const [dateFilter, setDateFilter] = useState<'week' | 'month' | 'all'>('week')
  const [expandedDates, setExpandedDates] = useState<Set<string>>(new Set())
  const [todayMetrics, setTodayMetrics] = useState<HealthMetrics>(getTodayMetrics())
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Filter entries based on selected date range
  const getFilteredEntries = (): DailyEntry[] => {
    const today = new Date()
    let cutoffDate = new Date()

    switch (dateFilter) {
      case 'week':
        cutoffDate.setDate(today.getDate() - 7)
        break
      case 'month':
        cutoffDate.setDate(today.getDate() - 30)
        break
      case 'all':
        cutoffDate.setFullYear(2000)
        break
    }

    return entries.filter((entry) => {
      const entryDate = new Date(entry.date)
      return entryDate >= cutoffDate
    })
  }

  // Handle quick action clicks
  const handleQuickAction = (action: string) => {
    let message = ''
    switch (action) {
      case 'log':
        message = "Log today's health metrics - I've slept well, drank water regularly, exercised, and feel good overall"
        break
      case 'summary':
        message = 'Show me a summary of my health metrics for this week'
        break
      case 'recommendations':
        message = 'What recommendations do you have to improve my health?'
        break
    }
    setInputValue(message)
  }

  // Handle message submission
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    if (!inputValue.trim()) return

    // Add user message
    const userMessage: ChatMessage = {
      id: `msg-${Date.now()}`,
      type: 'user',
      content: inputValue,
      timestamp: new Date().toISOString(),
    }

    setMessages((prev) => [...prev, userMessage])
    setInputValue('')
    setLoading(true)

    try {
      // Call the Health Tracker Agent
      const result = await callAIAgent(inputValue, AGENT_ID)

      let agentContent = ''

      if (result.success && result.response) {
        // Handle both structured and text responses
        if (typeof result.response === 'string') {
          agentContent = result.response
        } else if (result.response.result && typeof result.response.result === 'object') {
          agentContent = result.response.result.response || result.response.result.message || 'I processed your request successfully!'
        } else if (result.response.result && typeof result.response.result === 'string') {
          agentContent = result.response.result
        } else if (result.response.message) {
          agentContent = result.response.message
        } else if (result.response.response) {
          agentContent = result.response.response
        } else {
          agentContent = JSON.stringify(result.response, null, 2)
        }

        // Update metrics if action was taken
        if (result.response.result?.action_taken) {
          // Simulate metric updates based on user input
          if (
            inputValue.toLowerCase().includes('sleep') ||
            inputValue.toLowerCase().includes('logged')
          ) {
            setTodayMetrics((prev) => ({
              ...prev,
              sleep: Math.min(prev.sleep + 1, 8),
            }))
          }
          if (inputValue.toLowerCase().includes('water')) {
            setTodayMetrics((prev) => ({
              ...prev,
              water: Math.min(prev.water + 1, 8),
            }))
          }
          if (inputValue.toLowerCase().includes('exercise')) {
            setTodayMetrics((prev) => ({
              ...prev,
              exercise: Math.min(prev.exercise + 15, 120),
            }))
          }
          if (inputValue.toLowerCase().includes('mood') || inputValue.toLowerCase().includes('feel')) {
            setTodayMetrics((prev) => ({
              ...prev,
              mood: Math.min(prev.mood + 1, 5),
            }))
          }
        }
      } else {
        agentContent = result.error || 'Sorry, I encountered an error processing your request. Please try again.'
      }

      // Add agent response
      const agentMessage: ChatMessage = {
        id: `msg-${Date.now()}`,
        type: 'agent',
        content: agentContent,
        timestamp: new Date().toISOString(),
      }

      setMessages((prev) => [...prev, agentMessage])
    } catch (error) {
      const errorMessage: ChatMessage = {
        id: `msg-${Date.now()}`,
        type: 'agent',
        content: 'Sorry, there was a connection error. Please try again.',
        timestamp: new Date().toISOString(),
      }
      setMessages((prev) => [...prev, errorMessage])
    } finally {
      setLoading(false)
    }
  }

  const filteredEntries = getFilteredEntries()

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-40">
        <div className="max-w-full px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 hover:bg-gray-100 rounded-lg lg:hidden"
            >
              {sidebarOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
            <h1 className="text-2xl font-bold text-emerald-600">HealthTrack</h1>
          </div>
          <div className="text-sm text-gray-600">{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</div>
        </div>
      </header>

      <div className="flex h-[calc(100vh-73px)]">
        {/* Sidebar - Metrics */}
        <aside
          className={`${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          } lg:translate-x-0 fixed lg:relative w-80 bg-white shadow-lg transition-transform duration-300 overflow-y-auto`}
        >
          <div className="p-6">
            <h2 className="text-lg font-bold text-gray-800 mb-6">Today's Health</h2>

            <div className="space-y-4">
              <MetricCard
                icon={<Bed className="h-8 w-8" />}
                label="Sleep"
                value={todayMetrics.sleep}
                unit="hours"
                color="bg-gradient-to-br from-indigo-400 to-indigo-600"
              />

              <MetricCard
                icon={<Droplet className="h-8 w-8" />}
                label="Water"
                value={todayMetrics.water}
                unit="glasses"
                color="bg-gradient-to-br from-blue-400 to-blue-600"
              />

              <MetricCard
                icon={<Footprints className="h-8 w-8" />}
                label="Exercise"
                value={todayMetrics.exercise}
                unit="minutes"
                color="bg-gradient-to-br from-orange-400 to-orange-600"
              />

              <MetricCard
                icon={<Smile className="h-8 w-8" />}
                label="Mood"
                value={todayMetrics.mood}
                unit="/ 5"
                color="bg-gradient-to-br from-pink-400 to-pink-600"
              />
            </div>

            {/* Quick Stats */}
            <div className="mt-8 pt-6 border-t border-gray-200">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">Quick Stats</h3>
              <div className="space-y-2 text-sm text-gray-600">
                <div className="flex justify-between">
                  <span>This Week Average</span>
                  <Badge variant="outline">7.2 hrs sleep</Badge>
                </div>
                <div className="flex justify-between">
                  <span>Streak Days</span>
                  <Badge className="bg-emerald-100 text-emerald-700">12 days</Badge>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 flex flex-col overflow-hidden">
          <Tabs defaultValue="dashboard" className="flex-1 flex flex-col">
            {/* Tab Navigation */}
            <div className="border-b border-gray-200 bg-white px-6">
              <TabsList className="bg-transparent border-b-0">
                <TabsTrigger value="dashboard" className="data-[state=active]:border-b-2 data-[state=active]:border-emerald-500 rounded-none">
                  Dashboard
                </TabsTrigger>
                <TabsTrigger value="history" className="data-[state=active]:border-b-2 data-[state=active]:border-emerald-500 rounded-none">
                  History & Trends
                </TabsTrigger>
              </TabsList>
            </div>

            {/* Dashboard Tab */}
            <TabsContent value="dashboard" className="flex-1 flex flex-col overflow-hidden">
              <div className="flex-1 flex flex-col gap-4 p-6 overflow-y-auto">
                {/* Chat Messages */}
                <div className="bg-white rounded-lg shadow-sm p-4 flex-1 overflow-y-auto">
                  {messages.map((message) => (
                    <ChatBubble key={message.id} message={message} />
                  ))}
                  {loading && (
                    <div className="flex items-center gap-2 text-gray-600 mb-4">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span className="text-sm">HealthTrack is thinking...</span>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Quick Actions */}
                <div className="flex gap-2 flex-wrap">
                  <Button
                    onClick={() => handleQuickAction('log')}
                    variant="outline"
                    size="sm"
                    className="text-xs border-emerald-200 hover:bg-emerald-50"
                  >
                    Log today's health
                  </Button>
                  <Button
                    onClick={() => handleQuickAction('summary')}
                    variant="outline"
                    size="sm"
                    className="text-xs border-emerald-200 hover:bg-emerald-50"
                  >
                    Show weekly summary
                  </Button>
                  <Button
                    onClick={() => handleQuickAction('recommendations')}
                    variant="outline"
                    size="sm"
                    className="text-xs border-emerald-200 hover:bg-emerald-50"
                  >
                    Get recommendations
                  </Button>
                </div>

                {/* Input Form */}
                <form onSubmit={handleSubmit} className="flex gap-2">
                  <Input
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder="Tell me about your health today..."
                    disabled={loading}
                    className="flex-1"
                  />
                  <Button
                    type="submit"
                    disabled={loading || !inputValue.trim()}
                    className="bg-emerald-500 hover:bg-emerald-600"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </form>
              </div>
            </TabsContent>

            {/* History Tab */}
            <TabsContent value="history" className="flex-1 overflow-y-auto">
              <div className="p-6 space-y-6">
                {/* Date Filter */}
                <DateFilter filter={dateFilter} onFilterChange={setDateFilter} />

                {/* Daily Entry Cards */}
                <div className="space-y-4">
                  {filteredEntries.map((entry) => {
                    const isExpanded = expandedDates.has(entry.date)
                    const entryDate = new Date(entry.date)
                    const formattedDate = entryDate.toLocaleDateString('en-US', {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                    })

                    return (
                      <Card
                        key={entry.date}
                        className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow"
                        onClick={() => {
                          setExpandedDates((prev) => {
                            const next = new Set(prev)
                            if (next.has(entry.date)) {
                              next.delete(entry.date)
                            } else {
                              next.add(entry.date)
                            }
                            return next
                          })
                        }}
                      >
                        <CardHeader className="pb-3">
                          <div className="flex items-center justify-between">
                            <CardTitle className="text-base">{formattedDate}</CardTitle>
                            {isExpanded ? <ChevronUp className="h-5 w-5 text-gray-500" /> : <ChevronDown className="h-5 w-5 text-gray-500" />}
                          </div>
                        </CardHeader>

                        {/* Always visible summary */}
                        <CardContent className="pb-3">
                          <div className="grid grid-cols-4 gap-2">
                            <div className="text-center text-sm">
                              <div className="text-lg font-bold text-indigo-600">{entry.metrics.sleep}</div>
                              <div className="text-xs text-gray-600">Sleep</div>
                            </div>
                            <div className="text-center text-sm">
                              <div className="text-lg font-bold text-blue-600">{entry.metrics.water}</div>
                              <div className="text-xs text-gray-600">Water</div>
                            </div>
                            <div className="text-center text-sm">
                              <div className="text-lg font-bold text-orange-600">{entry.metrics.exercise}</div>
                              <div className="text-xs text-gray-600">Exercise</div>
                            </div>
                            <div className="text-center text-sm">
                              <div className="text-lg font-bold text-pink-600">{entry.metrics.mood}</div>
                              <div className="text-xs text-gray-600">Mood</div>
                            </div>
                          </div>
                        </CardContent>

                        {/* Expandable details */}
                        {isExpanded && (
                          <div className="border-t border-gray-200 px-6 py-4 bg-gray-50 space-y-2 text-sm">
                            <div className="flex justify-between">
                              <span className="text-gray-600">Sleep Quality</span>
                              <span className="font-medium">{entry.metrics.sleep} hours</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-600">Water Intake</span>
                              <span className="font-medium">{entry.metrics.water} glasses</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-600">Exercise Time</span>
                              <span className="font-medium">{entry.metrics.exercise} minutes</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-600">Mood Rating</span>
                              <span className="font-medium">{entry.metrics.mood} / 5</span>
                            </div>
                          </div>
                        )}
                      </Card>
                    )
                  })}
                </div>

                {/* Trend Charts */}
                <div className="mt-8">
                  <h2 className="text-lg font-bold text-gray-800 mb-6">Trends</h2>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <TrendChart data={filteredEntries} label="Sleep" metric="sleep" />
                    <TrendChart data={filteredEntries} label="Water" metric="water" />
                    <TrendChart data={filteredEntries} label="Exercise" metric="exercise" />
                    <TrendChart data={filteredEntries} label="Mood" metric="mood" />
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </main>
      </div>

      {/* Mobile overlay for sidebar */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 lg:hidden z-30"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  )
}
