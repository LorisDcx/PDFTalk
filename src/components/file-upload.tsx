'use client'

import { useCallback, useState } from 'react'
import { useDropzone, type FileRejection } from 'react-dropzone'
import { Upload, File, X, Loader2 } from 'lucide-react'
import { Button } from './ui/button'
import { cn, formatFileSize } from '@/lib/utils'
import { useToast } from './ui/use-toast'
import { useLanguage } from '@/lib/i18n'

interface FileUploadProps {
  onUpload: (file: File) => Promise<boolean>
  maxSize?: number // in bytes
  disabled?: boolean
  initialFile?: File
  busyLabel?: string
  onFileChange?: (file?: File) => void
}

export function FileUpload({ onUpload, maxSize = 20 * 1024 * 1024, disabled, initialFile, busyLabel, onFileChange }: FileUploadProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(initialFile || null)
  const [isUploading, setIsUploading] = useState(false)
  const { toast } = useToast()
  const { t, language } = useLanguage()
  const fileSize = (bytes: number) => language === 'fr'
    ? formatFileSize(bytes).replace('Bytes', 'octets').replace('KB', 'Ko').replace('MB', 'Mo').replace('.', ',')
    : formatFileSize(bytes)

  const onDrop = useCallback((acceptedFiles: File[], rejectedFiles: FileRejection[]) => {
    if (rejectedFiles.length > 0) {
      const error = rejectedFiles[0].errors[0]
      toast({
        title: t('invalidFile'),
        description: error.code === 'file-too-large' 
          ? t('fileTooLarge').replace('{size}', formatFileSize(maxSize))
          : t('onlyPdfAccepted'),
        variant: 'destructive',
      })
      return
    }

    if (acceptedFiles.length > 0) {
      setSelectedFile(acceptedFiles[0])
      onFileChange?.(acceptedFiles[0])
    }
  }, [maxSize, toast, t, onFileChange])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
    },
    maxSize,
    multiple: false,
    disabled: disabled || isUploading,
  })

  const handleUpload = async () => {
    if (!selectedFile) return

    setIsUploading(true)
    try {
      const completed = await onUpload(selectedFile)
      if (completed) { setSelectedFile(null); onFileChange?.() }
    } catch (error) {
      console.error('Upload error:', error)
      toast({
        title: t('uploadFailed'),
        description: t('uploadFailedDesc'),
        variant: 'destructive',
      })
    } finally {
      setIsUploading(false)
    }
  }

  const clearFile = () => {
    setSelectedFile(null)
    onFileChange?.()
  }

  return (
    <div className="w-full">
      {!selectedFile ? (
        <div
          {...getRootProps({ role: 'button', 'aria-label': t('selectPdf') })}
          className={cn(
            'flex flex-col items-center justify-center rounded-2xl border border-dashed bg-white px-5 py-8 text-center transition-colors cursor-pointer group sm:py-10',
            isDragActive ? 'border-[var(--cd-brand)] bg-[#fff4ec]' : 'border-[#c9b5a7] hover:border-[var(--cd-brand)] hover:bg-[#fff7f0]',
            (disabled || isUploading) && 'opacity-50 cursor-not-allowed'
          )}
        >
          <input {...getInputProps({ 'aria-label': t('selectPdf') })} />
          <div className={cn(
            "transition-transform duration-300",
            isDragActive ? "scale-110 -translate-y-2" : "group-hover:scale-105"
          )}>
            <Upload className="mx-auto mb-4 size-8 text-[var(--cd-brand)]" />
          </div>
          <p className="mb-4 hidden text-lg font-medium sm:block">
            {language === 'fr' ? (isDragActive ? 'Dépose ton PDF ici' : 'Glisse ton PDF ici') : (isDragActive ? t('dropPdfHere') : t('dragDropPdf'))}
          </p>
          <span className="inline-flex min-h-11 items-center rounded-xl bg-[var(--cd-brand)] px-5 text-base font-semibold text-white group-hover:bg-[var(--cd-brand-hover)]">{t('selectPdf')}</span>
        </div>
      ) : (
        <div className="rounded-2xl border border-[var(--cd-line)] bg-white p-4 sm:p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#fff0e4]">
              <File className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium truncate">{selectedFile.name}</p>
              <p className="text-sm text-muted-foreground">{fileSize(selectedFile.size)}</p>
            </div>
            <Button type="button" variant="ghost" size="icon" aria-label={t('change')} onClick={clearFile} disabled={isUploading} className="size-11 hover:bg-destructive/10 hover:text-destructive transition-colors">
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="mt-4 flex gap-2">
            <Button type="button" onClick={handleUpload} disabled={isUploading || disabled} className="cd-action min-h-12 w-full">
              {isUploading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {busyLabel || t('analyzing')}
                </>
              ) : (
                t('analyzeDocument')
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
