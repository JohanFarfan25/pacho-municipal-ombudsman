import React, { useState } from 'react';
import { apiClient } from '../../api/client';
import { Search, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { ApiError } from '../../utils/apiError';
import { PQRSD_TYPE_LABELS, formatLocalDateTime, labelOf } from '../../utils/pqrsdLabels';
import { PageHero } from '../../components/common/PageHero';


interface QueryResult {
  filing_number: string;
  pqrsd_type: string;
  status: string;
  subject: string;
  filing_date: string;
  legal_terms: string;
  responded_at?: string;
  response_notes?: string;
}

export const PqrsdStatusPage: React.FC = () => {
  const [filingNumber, setFilingNumber] = useState<string>('');
  const [securityHash, setSecurityHash] = useState<string>('');
  const [idNumber, setIdNumber] = useState<string>('');
  const [useToken, setUseToken] = useState<boolean>(true);

  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<QueryResult | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setResult(null);

    const payload: Record<string, string> = { filing_number: filingNumber.trim() };
    if (useToken) {
      payload.security_hash = securityHash.trim();
    } else {
      payload.id_number = idNumber.trim();
    }

    try {
      const res = await apiClient.post('/public/pqrsd/query', payload);
      setResult(res.data);
    } catch (caught) {
      const err = caught as ApiError;
      if (err.response?.status === 429) {
        setErrorMsg(err.response.data?.message ?? 'Ha realizado demasiadas consultas en poco tiempo. Espere un minuto e intente nuevamente.');
      } else if (err.response && err.response.data && err.response.data.message) {
        setErrorMsg(err.response.data.message);
      } else {
        setErrorMsg('No se encontró el radicado o los datos de validación no coinciden.');
      }
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'radicado':
        return (
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-pacho-blue border border-blue-200">
            Radicado (En espera de reparto)
          </span>
        );
      case 'en_tramite':
        return (
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
            En Trámite (En proyección)
          </span>
        );
      case 'respondido':
        return (
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
            Respondido (Respuesta Oficial Emitida)
          </span>
        );
      case 'archivado':
        return (
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-paper-alt text-pacho-navy/70 border border-pacho-navy/15">
            Archivado
          </span>
        );
      default:
        return <span>{status}</span>;
    }
  };

  return (
    <div>
      <PageHero
        title="Consulta y Seguimiento de Radicado"
        description="Ingrese su número de radicado oficial junto con su código criptográfico o número de documento para verificar el estado de su trámite en tiempo real."
        breadcrumbs={[
          { label: 'Atención Ciudadana', to: '/atencion-ciudadana' },
          { label: 'PQRSD', to: '/pqrsd' },
        ]}
      />
      <div className="max-w-4xl mx-auto py-12 px-4 space-y-8">

      {/* Formulario de Consulta */}
      <form onSubmit={handleSearch} className="bg-white p-6 sm:p-8 rounded-lg border border-pacho-navy/10 space-y-5">
        <div>
          <label htmlFor="filing_number" className="block text-xs font-bold text-pacho-navy/80 mb-1">
            Número de Radicado Oficial <span className="text-red-600">*</span>
          </label>
          <input
            type="text"
            id="filing_number"
            required
            value={filingNumber}
            onChange={(e) => setFilingNumber(e.target.value)}
            placeholder="Ej. PMP-2026-0001"
            className="w-full px-3 py-2.5 text-sm rounded-md border border-pacho-navy/20 bg-white focus:ring-2 focus:ring-pacho-blue focus:outline-none font-mono uppercase"
          />
        </div>

        {/* Selector de método de validación */}
        <div className="space-y-3">
          <span className="block text-xs font-bold text-pacho-navy/80">
            Validar identidad mediante:
          </span>
          <div className="flex gap-4">
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="radio"
                name="auth_mode"
                checked={useToken}
                onChange={() => setUseToken(true)}
                className="accent-pacho-blue"
              />
              <span>Código de Seguridad (Token del acuse)</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="radio"
                name="auth_mode"
                checked={!useToken}
                onChange={() => setUseToken(false)}
                className="accent-pacho-blue"
              />
              <span>Cédula o NIT del solicitante</span>
            </label>
          </div>
        </div>

        {useToken ? (
          <div>
            <label htmlFor="security_hash" className="block text-xs font-bold text-pacho-navy/80 mb-1">
              Código de Seguridad (Token) <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              id="security_hash"
              required
              value={securityHash}
              onChange={(e) => setSecurityHash(e.target.value)}
              placeholder="Pegue aquí el token de seguridad que recibió al radicar"
              className="w-full px-3 py-2.5 text-xs rounded-md border border-pacho-navy/20 bg-white focus:ring-2 focus:ring-pacho-blue focus:outline-none font-mono"
            />
          </div>
        ) : (
          <div>
            <label htmlFor="id_number" className="block text-xs font-bold text-pacho-navy/80 mb-1">
              Número de Identificación o NIT <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              id="id_number"
              required
              value={idNumber}
              onChange={(e) => setIdNumber(e.target.value)}
              placeholder="Número de documento ingresado al radicar"
              className="w-full px-3 py-2.5 text-sm rounded-md border border-pacho-navy/20 bg-white focus:ring-2 focus:ring-pacho-blue focus:outline-none font-mono"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-pacho-blue hover:bg-pacho-blue-dark text-white font-semibold py-3 px-6 rounded-md transition-colors text-sm flex items-center justify-center gap-2 focus:outline-none focus:ring-4 focus:ring-pacho-blue/30 disabled:opacity-50"
        >
          {loading ? (
            <span>Consultando expediente...</span>
          ) : (
            <>
              <Search size={18} />
              <span>Consultar Estado</span>
            </>
          )}
        </button>
      </form>

      {errorMsg && (
        <div className="p-4 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-3">
          <AlertCircle size={20} className="shrink-0 mt-0.5" />
          <p>{errorMsg}</p>
        </div>
      )}

      {/* Resultados de la consulta */}
      {result && (
        <div className="bg-white rounded-lg border border-pacho-navy/10 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-pacho-navy/10 pb-4">
            <div>
              <span className="text-xs text-pacho-navy/50 font-semibold">Expediente oficial:</span>
              <h2 className="font-display text-2xl font-semibold text-pacho-blue">
                {result.filing_number}
              </h2>
            </div>
            <div>{getStatusBadge(result.status)}</div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3 bg-paper-alt rounded-md">
              <span className="text-pacho-navy/50 font-medium block">Fecha de Radicación:</span>
              <span className="font-semibold text-pacho-navy text-sm">{formatLocalDateTime(result.filing_date)}</span>
            </div>

            <div className="p-3 bg-paper-alt rounded-md">
              <span className="text-pacho-navy/50 font-medium block">Tipo de Trámite:</span>
              <span className="font-semibold text-pacho-green text-sm">{labelOf(PQRSD_TYPE_LABELS, result.pqrsd_type)}</span>
            </div>
          </div>

          <div className="p-4 bg-paper-alt rounded-md space-y-1">
            <span className="text-xs text-pacho-navy/50 font-medium block">Asunto Radicado:</span>
            <p className="font-semibold text-sm text-pacho-navy">{result.subject}</p>
          </div>

          {/* Respuesta institucional si ya fue emitida */}
          {result.status === 'respondido' && result.response_notes && (
            <div className="record-card p-5 space-y-3">
              <div className="flex items-center gap-2 text-pacho-green font-semibold text-sm">
                <CheckCircle2 size={20} />
                <span>Respuesta Institucional Oficial de la Personería</span>
              </div>
              <p className="text-sm text-pacho-navy whitespace-pre-wrap leading-relaxed">
                {result.response_notes}
              </p>
              {result.responded_at && (
                <span className="text-[11px] text-pacho-navy/50 block">
                  Fecha de expedición de respuesta: {formatLocalDateTime(result.responded_at)}
                </span>
              )}
            </div>
          )}

          <div className="p-4 rounded-md border-l-4 border-pacho-orange bg-pacho-orange/5 text-xs text-pacho-navy/80">
            <span className="font-semibold text-pacho-navy block mb-0.5">Término Legal:</span>
            {result.legal_terms}
          </div>
        </div>
      )}
      </div>
    </div>
  );
};