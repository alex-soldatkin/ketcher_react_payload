'use client'

import { Button } from '@payloadcms/ui'
import { useState } from 'react'

export function SeedBackboneModificationsButton() {
  const [isSeeding, setIsSeeding] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const handleSeed = async () => {
    setIsSeeding(true)
    setMessage(null)

    try {
      const response = await fetch('/api/seed/backbone-modifications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      const data = await response.json()

      if (data.success) {
        setMessage({
          type: 'success',
          text: `${data.message}. ${data.modifications?.length || 0} modifications added.`,
        })
        // Refresh the page to show new data
        setTimeout(() => window.location.reload(), 1500)
      } else {
        setMessage({
          type: 'error',
          text: data.message || 'Failed to seed backbone modifications',
        })
      }
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'An error occurred',
      })
    } finally {
      setIsSeeding(false)
    }
  }

  return (
    <div style={{ marginBottom: '1rem', padding: '1rem', background: '#f5f5f5', borderRadius: '4px' }}>
      <div style={{ marginBottom: '0.5rem' }}>
        <strong>Seed Backbone Modifications from Ketcher</strong>
        <p style={{ fontSize: '0.875rem', color: '#666', margin: '0.25rem 0' }}>
          Import phosphate modifications from Ketcher monomer library (sP, msP, moeP, etc.)
        </p>
      </div>
      
      <Button
        onClick={handleSeed}
        disabled={isSeeding}
        buttonStyle="primary"
      >
        {isSeeding ? 'Seeding...' : 'Seed from Ketcher Data'}
      </Button>

      {message && (
        <div
          style={{
            marginTop: '0.75rem',
            padding: '0.5rem',
            borderRadius: '4px',
            background: message.type === 'success' ? '#d4edda' : '#f8d7da',
            color: message.type === 'success' ? '#155724' : '#721c24',
            fontSize: '0.875rem',
          }}
        >
          {message.text}
        </div>
      )}
    </div>
  )
}

// Default export for Payload
export default SeedBackboneModificationsButton
