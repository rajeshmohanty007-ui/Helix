"use client"

import { createContext, useCallback, useContext, useRef, useState } from "react"
import Toast from "../ui/Toast"

const ToastContext = createContext()

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null)
  const nextIdRef = useRef(0)

  const showToast = useCallback((
    message,
    type = "info",
    duration = 3500
  ) => {
    nextIdRef.current += 1
    setToast({
      id: nextIdRef.current,
      message,
      type,
      duration,
    })
  }, [])

  const handleClose = useCallback((closedId) => {
    setToast((prev) => (prev?.id === closedId ? null : prev))
  }, [])

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}

      {toast && (
        <Toast
          key={toast.id}
          {...toast}
          onClose={handleClose}
        />
      )}
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}