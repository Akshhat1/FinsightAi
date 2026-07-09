'use client'

import { useState, useRef } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Upload, Sparkles, Mic, MicOff, CheckCircle, Send } from 'lucide-react'

export function UploadZone() {
  const [isDragActive, setIsDragActive] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [voiceText, setVoiceText] = useState('')
  const [manualText, setManualText] = useState('')
  const [showManual, setShowManual] = useState(false)
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'success' | 'error'>('idle')
  const [statusMsg, setStatusMsg] = useState('')
  const recognitionRef = useRef<any>(null)

  const showStatus = (type: 'success' | 'error', msg = '') => {
    setUploadStatus(type)
    setStatusMsg(msg)
    setTimeout(() => { setUploadStatus('idle'); setStatusMsg('') }, 4000)
  }

  // ── File upload ────────────────────────────────────────────────────────────
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') setIsDragActive(true)
    else if (e.type === 'dragleave') setIsDragActive(false)
  }

  const uploadFile = async (file: File) => {
    setIsUploading(true)
    const formData = new FormData()
    formData.append('file', file)
    try {
      const res = await fetch('http://localhost:8080/api/bills/upload', { method: 'POST', body: formData })
      const data = await res.json()
      if (data.status === 'success') {
        window.dispatchEvent(new Event('billUploaded'))
        showStatus('success', `✅ Processed: ${data.data?.vendor || file.name}`)
      } else {
        showStatus('error', data.message || 'Upload failed')
      }
    } catch {
      showStatus('error', 'Cannot reach backend (port 8080)')
    } finally {
      setIsUploading(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation(); setIsDragActive(false)
    if (e.dataTransfer.files?.[0]) uploadFile(e.dataTransfer.files[0])
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) uploadFile(e.target.files[0])
  }

  // ── Submit text (voice or manual) to backend ───────────────────────────────
  const submitVoice = async (text: string) => {
    if (!text.trim()) return
    setIsUploading(true)
    console.log('[Voice] Sending to backend:', text)
    try {
      const res = await fetch('http://localhost:8080/api/bills/voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      })
      const data = await res.json()
      console.log('[Voice] Response:', data)
      if (data.status === 'success') {
        window.dispatchEvent(new Event('billUploaded'))
        showStatus('success', `✅ Added: ${data.data?.vendor || text.slice(0, 30)}`)
        setVoiceText('')
        setManualText('')
        setShowManual(false)
      } else {
        showStatus('error', data.message || 'Voice processing failed')
      }
    } catch (err) {
      console.error('[Voice] Error:', err)
      showStatus('error', 'Cannot reach backend (port 8080)')
    } finally {
      setIsUploading(false)
    }
  }

  // ── Web Speech API ─────────────────────────────────────────────────────────
  const toggleVoice = () => {
    // Check browser support
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition

    if (!SpeechRecognition) {
      // Browser doesn't support it — show manual text input instead
      setShowManual(true)
      return
    }

    if (isListening) {
      recognitionRef.current?.stop()
      setIsListening(false)
      return
    }

    try {
      const recognition = new SpeechRecognition()
      recognition.lang = 'en-US'   // en-US has best support; works for Indian English too
      recognition.continuous = false
      recognition.interimResults = false
      recognition.maxAlternatives = 1
      recognitionRef.current = recognition

      recognition.onstart = () => {
        console.log('[Voice] Recognition started')
        setIsListening(true)
      }

      recognition.onresult = async (event: any) => {
        const transcript = event.results[0][0].transcript
        console.log('[Voice] Transcript:', transcript)
        setVoiceText(transcript)
        setIsListening(false)
        await submitVoice(transcript)
      }

      recognition.onerror = (event: any) => {
        console.error('[Voice] Error:', event.error)
        setIsListening(false)
        
        if (event.error === 'no-speech') {
          setShowManual(true)
          showStatus('error', 'No speech detected. You can type it below instead!')
        } else if (event.error === 'not-allowed') {
          alert('Microphone access denied.\n\nFix: Click the 🔒 icon in your browser address bar → Allow Microphone → Refresh the page.')
        } else if (event.error === 'network') {
          setShowManual(true)
          showStatus('error', 'Speech API needs internet. Please type below.')
        } else {
          setShowManual(true)
          showStatus('error', `Voice error: ${event.error}. Please type below.`)
        }
      }

      recognition.onend = () => setIsListening(false)
      recognition.start()
    } catch (err) {
      console.error('[Voice] Failed to start:', err)
      setShowManual(true)
    }
  }

  return (
    <Card className="border border-dashed border-accent bg-card hover:border-accent/80 transition-colors">
      <CardContent className="pt-6">
        <div
          onDragEnter={handleDrag} onDragLeave={handleDrag} onDragOver={handleDrag} onDrop={handleDrop}
          className={`rounded-lg border-2 border-dashed border-accent/50 p-8 text-center transition-all ${isDragActive ? 'border-accent bg-accent/5' : ''}`}
        >
          <div className="flex flex-col items-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-accent/10">
              {uploadStatus === 'success'
                ? <CheckCircle className="h-8 w-8 text-green-500" />
                : <Sparkles className="h-8 w-8 text-accent" />}
            </div>

            <div>
              <h3 className="text-lg font-semibold text-foreground">
                {isUploading ? 'Gemini AI is processing...'
                  : isListening ? '🎤 Listening... speak clearly'
                  : uploadStatus === 'success' ? 'Bill Processed!'
                  : 'Upload Bill or Receipt'}
              </h3>
              <p className="text-sm text-muted-foreground mt-1">
                {statusMsg ||
                  (isListening ? 'Say: "Swiggy food 450 rupees" or "Uber ride 280"'
                  : voiceText ? `Heard: "${voiceText}"`
                  : 'Drag & drop images, click to select, or use voice input')}
              </p>
            </div>

            <div className="flex gap-3 pt-1 flex-wrap justify-center">
              {/* File upload */}
              <label className="cursor-pointer">
                <input
                  type="file"
                  className="hidden"
                  accept="image/png,image/jpeg,image/jpg,application/pdf"
                  onChange={handleFileChange}
                  disabled={isUploading || isListening}
                />
                <Button asChild disabled={isUploading || isListening}>
                  <span><Upload className="h-4 w-4 mr-2" />Select File</span>
                </Button>
              </label>

              {/* Voice input */}
              <Button
                variant={isListening ? 'destructive' : 'outline'}
                onClick={toggleVoice}
                disabled={isUploading}
                className={isListening ? 'animate-pulse' : ''}
              >
                {isListening
                  ? <><MicOff className="h-4 w-4 mr-2" />Stop</>
                  : <><Mic className="h-4 w-4 mr-2" />🎤 Speak Receipt</>}
              </Button>
            </div>

            {/* Manual text fallback */}
            {showManual && (
              <div className="w-full mt-2 flex gap-2">
                <Input
                  placeholder='Type receipt details e.g. "Swiggy food 450 rupees"'
                  value={manualText}
                  onChange={e => setManualText(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') submitVoice(manualText) }}
                  disabled={isUploading}
                  className="flex-1 text-sm"
                />
                <Button
                  size="icon"
                  onClick={() => submitVoice(manualText)}
                  disabled={isUploading || !manualText.trim()}
                >
                  <Send className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setShowManual(false)}>✕</Button>
              </div>
            )}

            <p className="text-xs text-muted-foreground">
              PDF · PNG · JPG · Voice (Chrome/Edge) · Text input
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
