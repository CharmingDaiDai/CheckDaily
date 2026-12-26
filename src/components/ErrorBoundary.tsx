import { Component } from 'react'
import { CircleAlert } from 'lucide-react'
import { Button } from './ui/button'
import type { ReactNode, ErrorInfo } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="center-page">
          <section className="panel callback-panel">
            <CircleAlert size={28} />
            <h1>页面加载出错</h1>
            <p className="muted">请重试，或返回今日清单。</p>
            <div className="toolbar">
              <Button variant="outline" onClick={() => this.setState({ hasError: false })}>重试</Button>
              <Button asChild><a href="/">返回首页</a></Button>
            </div>
          </section>
        </main>
      )
    }
    return this.props.children
  }
}
