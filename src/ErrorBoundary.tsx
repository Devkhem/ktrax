import { Component, type ReactNode } from 'react'

type State = { error: Error | null }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="fatal">
          <h1>แอปขัดข้อง</h1>
          <p>ข้อมูลในเครื่องยังอยู่ ลองเปิดใหม่</p>
          <button type="button" className="btn-primary" onClick={() => window.location.reload()}>
            เปิดใหม่
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
