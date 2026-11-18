import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '../../api/client';
import {
  CheckCircle2,
  AlertCircle,
  Upload,
  Printer,
  Copy,
  Check,
} from 'lucide-react';
import type { ApiError } from '../../utils/apiError';
import { APPLICANT_TYPE_LABELS, PQRSD_STATUS_LABELS, PQRSD_TYPE_LABELS, formatLocalDateTime, labelOf } from '../../utils/pqrsdLabels';
import { PageHero } from '../../components/common/PageHero';


interface ReceiptData {
  filing_number: string;
  security_hash: string;
  filing_date: string;
  pqrsd_type: string;
  subject: string;
  applicant_name: string;
  applicant_type: string;
  status: string;
  legal_response_terms: string;
  /** Fecha/hora (Y-m-d H:i:s) en que el ciudadano autorizó el tratamiento de datos. */
  data_consent_at?: string | null;
}

const DATA_CONSENT_TEXT =
  'Autorizo a la Personería Municipal de Pacho, como responsable del tratamiento, para recolectar, almacenar y usar mis datos personales con la finalidad exclusiva de tramitar y responder esta PQRSD, conforme a la Ley 1581 de 2012 y el Decreto 1377 de 2013. Conozco mis derechos a conocer, actualizar, rectificar y suprimir mis datos y a revocar esta autorización.';

export const PqrsdFilingPage: React.FC = () => {
  const [applicantType, setApplicantType] = useState<'natural' | 'juridica' | 'anonimo'>('natural');
  const [pqrsdType, setPqrsdType] = useState<string>('peticion');
  const [subject, setSubject] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [firstName, setFirstName] = useState<string>('');
  const [lastName, setLastName] = useState<string>('');
  const [companyName, setCompanyName] = useState<string>('');
  const [idType, setIdType] = useState<string>('CC');
  const [idNumber, setIdNumber] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [address, setAddress] = useState<string>('');
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [honeypot, setHoneypot] = useState<string>(''); // Antispam
  // Autorización de tratamiento de datos (Ley 1581 de 2012): nunca premarcada.
  const [dataConsent, setDataConsent] = useState<boolean>(false);
  const [consentError, setConsentError] = useState<string | null>(null);

  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<string[]>([]);
  // Cambiar la key remonta el formulario (incluido el input de archivo) al radicar otra solicitud.
  const [formKey, setFormKey] = useState<number>(0);

  const resetForm = () => {
    setApplicantType('natural');
    setPqrsdType('peticion');
    setSubject('');
    setDescription('');
    setFirstName('');
    setLastName('');
    setCompanyName('');
    setIdType('CC');
    setIdNumber('');
    setEmail('');
    setPhone('');
    setAddress('');
    setAttachedFile(null);
    setHoneypot('');
    setDataConsent(false);
    setConsentError(null);
    setErrorMsg(null);
    setFieldErrors([]);
    setCopied(false);
    setCopyError(null);
    setReceipt(null);
    setFormKey((k) => k + 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dataConsent) {
      setConsentError('Debe autorizar el tratamiento de sus datos personales para radicar la PQRSD.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    setFieldErrors([]);
    setConsentError(null);

    const formData = new FormData();
    formData.append('applicant_type', applicantType);
    formData.append('pqrsd_type', pqrsdType);
    formData.append('subject', subject);
    formData.append('description', description);

    // Solo se envían los campos visibles para el tipo de solicitante elegido,
    // para no arrastrar datos escritos antes de cambiar de tipo.
    if (applicantType === 'natural') {
      formData.append('first_name', firstName);
      formData.append('last_name', lastName);
      formData.append('id_type', idType);
      formData.append('id_number', idNumber);
      formData.append('email', email);
      if (phone) formData.append('phone', phone);
      if (address) formData.append('address', address);
    } else if (applicantType === 'juridica') {
      formData.append('company_name', companyName);
      formData.append('id_type', 'NIT');
      formData.append('id_number', idNumber);
      formData.append('first_name', firstName); // Representante
      formData.append('email', email);
    }
    // Anónimo: el formulario no muestra campos de identificación ni contacto.

    if (attachedFile) {
      formData.append('attached_file', attachedFile);
    }

    // Autorización expresa de tratamiento de datos personales (obligatoria).
    formData.append('data_consent', '1');

    // Antispam
    if (honeypot) {
      formData.append('website_hp', honeypot);
    }

    try {
      const response = await apiClient.post('/public/pqrsd', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (response.data && response.data.constancia) {
        setReceipt(response.data.constancia);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (caught) {
      const err = caught as ApiError;
      const status = err.response?.status;
      const data = err.response?.data;
      if (status === 429) {
        setErrorMsg(data?.message ?? 'Ha realizado demasiadas solicitudes en poco tiempo. Espere un minuto e intente nuevamente.');
      } else if (status === 422 && data?.errors) {
        setErrorMsg(data.message ?? 'Revise los campos del formulario.');
        const consentMsg = data.errors.data_consent;
        if (consentMsg) {
          setConsentError(Array.isArray(consentMsg) ? String(consentMsg[0]) : String(consentMsg));
        }
        setFieldErrors(
          Object.values(data.errors as Record<string, string[] | string>).flatMap((m) => (Array.isArray(m) ? m : [String(m)]))
        );
      } else if (data?.message) {
        setErrorMsg(data.message);
      } else {
        setErrorMsg('Ocurrió un error al procesar la radicación. Verifique los campos obligatorios.');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = async (text: string) => {
    setCopyError(null);
    try {
      // navigator.clipboard no existe en contextos no seguros (http) o navegadores antiguos.
      if (!navigator.clipboard) throw new Error('Clipboard API no disponible');
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyError('No fue posible copiar automáticamente. Seleccione el código y cópielo manualmente (Ctrl+C).');
    }
  };

  if (receipt) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-4">
        {/* Constancia de Radicación Oficial Imprimible */}
        <div className="bg-white border border-pacho-navy/10 rounded-lg overflow-hidden print:border-none">
          {/* Encabezado Constancia */}
          <div className="bg-pacho-navy border-t-4 border-pacho-orange text-white p-6 sm:p-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <span className="text-xs font-medium text-white/60">
                Constancia de recepción formal
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold mt-1">
                Radicado No. {receipt.filing_number}
              </h2>
              <p className="text-xs text-white/60 mt-0.5">
                Personería Municipal de Pacho, Cundinamarca · Ministerio Público
              </p>
            </div>

            <div className="flex items-center gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/25 transition-colors"
                title="Imprimir o guardar como PDF"
              >
                <Printer size={16} />
                <span>Imprimir acuse</span>
              </button>
            </div>
          </div>

          {/* Cuerpo del Acuse */}
          <div className="p-6 sm:p-8 space-y-6">
            <div className="record-card p-4 flex items-start gap-3">
              <CheckCircle2 size={24} className="text-pacho-green shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-pacho-navy space-y-1">
                <p className="font-semibold">
                  Su solicitud ha quedado radicada formalmente y se encuentra en trámite.
                </p>
                <p className="text-pacho-navy/70">
                  Guarde su número de radicado y código de seguridad para consultar el avance o respuesta en cualquier momento.
                </p>
              </div>
            </div>

            {/* Token de Seguridad */}
            <div className="bg-paper-alt p-4 rounded-md border border-pacho-navy/10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <span className="text-[11px] font-semibold text-pacho-navy/60 block">
                  Código criptográfico de consulta segura (token):
                </span>
                <code className="text-xs font-mono font-bold text-pacho-navy break-all select-all">
                  {receipt.security_hash}
                </code>
              </div>
              <button
                type="button"
                onClick={() => copyToClipboard(receipt.security_hash)}
                className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded bg-white hover:bg-paper text-xs font-semibold border border-pacho-navy/20 print:hidden"
              >
                {copied ? <Check size={14} className="text-pacho-green" /> : <Copy size={14} />}
                <span>{copied ? 'Copiado' : 'Copiar token'}</span>
              </button>
            </div>
            {copyError && (
              <p role="alert" className="text-xs text-red-700 -mt-4 print:hidden">{copyError}</p>
            )}

            {/* Metadatos del Trámite */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3 bg-paper-alt rounded-md">
                <span className="text-pacho-navy/60 font-medium block">Fecha y hora de radicación:</span>
                <span className="font-semibold text-pacho-navy text-sm">
                  {formatLocalDateTime(receipt.filing_date)}
                </span>
              </div>

              <div className="p-3 bg-paper-alt rounded-md">
                <span className="text-pacho-navy/60 font-medium block">Tipo de trámite:</span>
                <span className="font-semibold text-pacho-green text-sm">
                  {labelOf(PQRSD_TYPE_LABELS, receipt.pqrsd_type)}
                </span>
              </div>

              <div className="p-3 bg-paper-alt rounded-md">
                <span className="text-pacho-navy/60 font-medium block">Solicitante:</span>
                <span className="font-semibold text-pacho-navy text-sm">
                  {receipt.applicant_name} ({labelOf(APPLICANT_TYPE_LABELS, receipt.applicant_type)})
                </span>
              </div>

              <div className="p-3 bg-paper-alt rounded-md">
                <span className="text-pacho-navy/60 font-medium block">Estado inicial:</span>
                <span className="font-semibold text-pacho-blue text-sm">
                  {labelOf(PQRSD_STATUS_LABELS, receipt.status)}
                </span>
              </div>

              {receipt.data_consent_at && (
                <div className="p-3 bg-paper-alt rounded-md sm:col-span-2">
                  <span className="text-pacho-navy/60 font-medium block">Autorización de tratamiento de datos:</span>
                  <span className="font-semibold text-pacho-navy text-sm">
                    {formatLocalDateTime(receipt.data_consent_at)}
                  </span>
                </div>
              )}
            </div>

            {/* Asunto */}
            <div className="p-4 bg-paper-alt rounded-md">
              <span className="text-xs text-pacho-navy/60 font-medium block">Asunto radicado:</span>
              <p className="font-semibold text-sm text-pacho-navy mt-1">
                {receipt.subject}
              </p>
            </div>

            {/* Plazos de Ley */}
            <div className="p-4 rounded-md border-l-4 border-pacho-orange bg-pacho-orange/5 text-xs text-pacho-navy/80 space-y-1">
              <span className="font-semibold text-pacho-navy block">
                Plazo legal de respuesta (Ley 1755 de 2015 / CPACA):
              </span>
              <p>{receipt.legal_response_terms}</p>
            </div>

            {/* Botones de acción */}
            <div className="pt-4 flex flex-col sm:flex-row gap-3 print:hidden">
              <Link
                to="/pqrsd/consulta"
                className="flex-1 text-center bg-pacho-blue hover:bg-pacho-blue-dark text-white font-semibold py-2.5 px-4 rounded-md text-xs transition-colors"
              >
                Hacer seguimiento al radicado
              </Link>
              <button
                type="button"
                onClick={resetForm}
                className="flex-1 text-center bg-paper-alt hover:bg-pacho-navy/10 text-pacho-navy font-semibold py-2.5 px-4 rounded-md text-xs transition-colors border border-pacho-navy/15"
              >
                Radicar otra solicitud
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHero
        title="Radicación de PQRSD en Línea"
        description="Presente peticiones, quejas, reclamos, sugerencias o denuncias formalmente ante la Personería Municipal de Pacho. Su solicitud recibirá un número de radicado oficial consecutivo y seguimiento en línea."
        breadcrumbs={[{ label: 'Atención Ciudadana', to: '/atencion-ciudadana' }]}
      />
      <div className="max-w-4xl mx-auto py-12 px-4">

      {errorMsg && (
        <div role="alert" className="mb-6 p-4 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-3">
          <AlertCircle size={20} className="shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">No fue posible radicar la solicitud:</span>
            <p className="mt-0.5">{errorMsg}</p>
            {fieldErrors.length > 0 && (
              <ul className="mt-2 list-disc pl-5 space-y-0.5">
                {fieldErrors.map((msg, i) => <li key={i}>{msg}</li>)}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Formulario de Radicación */}
      <form key={formKey} onSubmit={handleSubmit} className="bg-white rounded-lg border border-pacho-navy/10 p-6 sm:p-8 space-y-8">
        {/* Campo trampa antispam oculto */}
        <div style={{ display: 'none' }} aria-hidden="true">
          <label htmlFor="website_hp">No completar este campo si eres humano</label>
          <input
            type="text"
            id="website_hp"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
          />
        </div>

        {/* 1. Tipo de Solicitante */}
        <fieldset className="space-y-3">
          <legend className="flex items-center gap-2 text-sm font-semibold text-pacho-navy">
            <span className="flex items-center justify-center w-5 h-5 rounded-full bg-pacho-navy text-white text-[11px] font-bold shrink-0">1</span>
            Identificación del solicitante <span className="text-red-600">*</span>
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {([
              { id: 'natural', label: 'Persona Natural', desc: 'Ciudadano particular con cédula' },
              { id: 'juridica', label: 'Persona Jurídica', desc: 'Empresa, entidad u ONG con NIT' },
              { id: 'anonimo', label: 'Anónimo', desc: 'Sin revelar identidad personal' },
            ] as const).map((type) => (
              <label
                key={type.id}
                className={`p-4 rounded-md border cursor-pointer transition-all flex flex-col justify-between ${
                  applicantType === type.id
                    ? 'border-pacho-green bg-pacho-green/5 ring-2 ring-pacho-green'
                    : 'border-pacho-navy/15 hover:bg-paper-alt'
                }`}
              >
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="applicant_type"
                    value={type.id}
                    checked={applicantType === type.id}
                    onChange={() => setApplicantType(type.id)}
                    className="accent-pacho-green h-4 w-4"
                  />
                  <span className="font-bold text-xs sm:text-sm text-pacho-navy">
                    {type.label}
                  </span>
                </div>
                <span className="text-[11px] text-pacho-navy/50 mt-1 pl-6">{type.desc}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {/* 2. Datos personales condicionales */}
        {applicantType === 'natural' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-pacho-navy/10">
            <div>
              <label htmlFor="first_name" className="block text-xs font-bold text-pacho-navy/80 mb-1">
                Nombres <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                id="first_name"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-pacho-navy/20 bg-white focus:ring-2 focus:ring-pacho-blue focus:outline-none"
                placeholder="Ej. María Fernanda"
              />
            </div>

            <div>
              <label htmlFor="last_name" className="block text-xs font-bold text-pacho-navy/80 mb-1">
                Apellidos <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                id="last_name"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-pacho-navy/20 bg-white focus:ring-2 focus:ring-pacho-blue focus:outline-none"
                placeholder="Ej. Gómez Rodríguez"
              />
            </div>

            <div>
              <label htmlFor="id_type" className="block text-xs font-bold text-pacho-navy/80 mb-1">
                Tipo de Identificación <span className="text-red-600">*</span>
              </label>
              <select
                id="id_type"
                value={idType}
                onChange={(e) => setIdType(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-pacho-navy/20 bg-white focus:ring-2 focus:ring-pacho-blue focus:outline-none"
              >
                <option value="CC">Cédula de Ciudadanía (CC)</option>
                <option value="TI">Tarjeta de Identidad (TI)</option>
                <option value="CE">Cédula de Extranjería (CE)</option>
                <option value="PASAPORTE">Pasaporte</option>
              </select>
            </div>

            <div>
              <label htmlFor="id_number" className="block text-xs font-bold text-pacho-navy/80 mb-1">
                Número de Documento <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                id="id_number"
                required
                value={idNumber}
                onChange={(e) => setIdNumber(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-pacho-navy/20 bg-white focus:ring-2 focus:ring-pacho-blue focus:outline-none"
                placeholder="Ej. 1023456789"
              />
            </div>

            <div>
              <label htmlFor="email" className="block text-xs font-bold text-pacho-navy/80 mb-1">
                Correo Electrónico <span className="text-red-600">*</span>
              </label>
              <input
                type="email"
                id="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-pacho-navy/20 bg-white focus:ring-2 focus:ring-pacho-blue focus:outline-none"
                placeholder="correo@ejemplo.com"
              />
              <span className="text-[10px] text-pacho-navy/50">Aquí recibirá el acuse de radicación y la respuesta formal.</span>
            </div>

            <div>
              <label htmlFor="phone" className="block text-xs font-bold text-pacho-navy/80 mb-1">
                Teléfono de Contacto (Opcional)
              </label>
              <input
                type="tel"
                id="phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-pacho-navy/20 bg-white focus:ring-2 focus:ring-pacho-blue focus:outline-none"
                placeholder="Ej. 312 345 6789"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="address" className="block text-xs font-bold text-pacho-navy/80 mb-1">
                Dirección de Notificación (Opcional)
              </label>
              <input
                type="text"
                id="address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-pacho-navy/20 bg-white focus:ring-2 focus:ring-pacho-blue focus:outline-none"
                placeholder="Ej. Calle 10 # 5-20, Pacho, Cundinamarca"
              />
            </div>
          </div>
        )}

        {applicantType === 'juridica' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-pacho-navy/10">
            <div className="sm:col-span-2">
              <label htmlFor="company_name" className="block text-xs font-bold text-pacho-navy/80 mb-1">
                Razón Social de la Empresa o Entidad <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                id="company_name"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-pacho-navy/20 bg-white focus:ring-2 focus:ring-pacho-blue focus:outline-none"
                placeholder="Ej. Veeduría Comunitaria de Pacho S.A.S."
              />
            </div>

            <div>
              <label htmlFor="nit_number" className="block text-xs font-bold text-pacho-navy/80 mb-1">
                NIT <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                id="nit_number"
                required
                value={idNumber}
                onChange={(e) => setIdNumber(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-pacho-navy/20 bg-white focus:ring-2 focus:ring-pacho-blue focus:outline-none"
                placeholder="Ej. 900.123.456-7"
              />
            </div>

            <div>
              <label htmlFor="rep_name" className="block text-xs font-bold text-pacho-navy/80 mb-1">
                Nombre del Representante Legal <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                id="rep_name"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-pacho-navy/20 bg-white focus:ring-2 focus:ring-pacho-blue focus:outline-none"
                placeholder="Ej. Carlos Pérez"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="corp_email" className="block text-xs font-bold text-pacho-navy/80 mb-1">
                Correo Electrónico Institucional de la Entidad <span className="text-red-600">*</span>
              </label>
              <input
                type="email"
                id="corp_email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-pacho-navy/20 bg-white focus:ring-2 focus:ring-pacho-blue focus:outline-none"
                placeholder="contacto@organizacion.org"
              />
            </div>
          </div>
        )}

        {applicantType === 'anonimo' && (
          <div className="p-4 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
            <p className="font-semibold">
              Nota sobre la radicación anónima:
            </p>
            <p>
              Conforme a la jurisprudencia constitucional, usted puede radicar su petición o denuncia sin aportar sus datos de identidad. Conserve cuidadosamente el número de radicado que se generará al finalizar para consultar la respuesta.
            </p>
          </div>
        )}

        {/* 2. Clasificación de PQRSD */}
        <div className="space-y-4 pt-2 border-t border-pacho-navy/10">
          <label htmlFor="pqrsd_type" className="flex items-center gap-2 text-sm font-semibold text-pacho-navy">
            <span className="flex items-center justify-center w-5 h-5 rounded-full bg-pacho-navy text-white text-[11px] font-bold shrink-0">2</span>
            Tipo de solicitud <span className="text-red-600">*</span>
          </label>
          <select
            id="pqrsd_type"
            value={pqrsdType}
            onChange={(e) => setPqrsdType(e.target.value)}
            className="w-full px-3 py-2.5 text-sm rounded-lg border border-pacho-navy/20 bg-white focus:ring-2 focus:ring-pacho-blue focus:outline-none font-medium"
          >
            <option value="peticion">Petición (Solicitud de información o documentos - 15 días)</option>
            <option value="queja">Queja (Inconformidad con la conducta de un servidor público - 15 días)</option>
            <option value="reclamo">Reclamo (Inconformidad por la prestación de un servicio público - 15 días)</option>
            <option value="denuncia">Denuncia (Poner en conocimiento presuntas faltas o delitos - 15 días)</option>
            <option value="sugerencia">Sugerencia (Propuesta de mejora para la gestión pública - 15 días)</option>
          </select>
        </div>

        {/* 4. Asunto y Descripción */}
        <div className="space-y-4">
          <div>
            <label htmlFor="subject" className="block text-sm font-bold text-pacho-navy mb-1">
              Asunto de la Solicitud <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              id="subject"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2.5 text-sm rounded-lg border border-pacho-navy/20 bg-white focus:ring-2 focus:ring-pacho-blue focus:outline-none"
              placeholder="Indique brevemente el motivo de su comunicación"
            />
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-bold text-pacho-navy mb-1">
              Descripción Clara y Detallada de los Hechos o Petición <span className="text-red-600">*</span>
            </label>
            <textarea
              id="description"
              required
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2.5 text-sm rounded-lg border border-pacho-navy/20 bg-white focus:ring-2 focus:ring-pacho-blue focus:outline-none"
              placeholder="Describa con la mayor precisión posible las circunstancias de tiempo, modo y lugar..."
            />
          </div>
        </div>

        {/* 5. Documento Adjunto */}
        <div className="space-y-2 pt-2 border-t border-pacho-navy/10">
          <label className="block text-sm font-bold text-pacho-navy">
            Archivo Adjunto Probatorio (Opcional)
          </label>
          <div className="border-2 border-dashed border-pacho-navy/20 rounded-md p-4 text-center hover:bg-paper-alt transition-colors">
            <input
              type="file"
              id="attached_file"
              onChange={(e) => setAttachedFile(e.target.files ? e.target.files[0] : null)}
              accept=".pdf,.jpg,.jpeg,.png"
              className="hidden"
            />
            <label htmlFor="attached_file" className="cursor-pointer flex flex-col items-center gap-1 text-xs">
              <Upload size={24} className="text-pacho-navy/40" />
              <span className="font-semibold text-pacho-blue">
                {attachedFile ? attachedFile.name : 'Haga clic para seleccionar un archivo'}
              </span>
              <span className="text-pacho-navy/50 text-[11px]">Formatos: PDF, JPG, PNG (Máximo 10 MB)</span>
            </label>
          </div>
        </div>

        {/* 6. Autorización de tratamiento de datos personales (Ley 1581 de 2012 / Decreto 1377 de 2013) */}
        <div className="pt-2 border-t border-pacho-navy/10">
          <div className={`flex items-start gap-3 p-3 rounded-md border ${consentError ? 'border-red-300 bg-red-50' : 'border-pacho-navy/15 bg-paper-alt'}`}>
            <input
              type="checkbox"
              id="data_consent"
              name="data_consent"
              required
              checked={dataConsent}
              onChange={(e) => {
                setDataConsent(e.target.checked);
                if (e.target.checked) setConsentError(null);
              }}
              aria-invalid={consentError ? true : undefined}
              aria-describedby={consentError ? 'data_consent_error' : !dataConsent ? 'data_consent_help' : undefined}
              className="mt-1 h-4 w-4 shrink-0 accent-pacho-green cursor-pointer"
            />
            <label htmlFor="data_consent" className="text-xs sm:text-sm text-pacho-navy/80 leading-relaxed cursor-pointer">
              {DATA_CONSENT_TEXT} <span className="text-red-600">*</span>
            </label>
          </div>
          {consentError ? (
            <p id="data_consent_error" role="alert" className="text-xs text-red-700 mt-1">{consentError}</p>
          ) : (
            !dataConsent && (
              <p id="data_consent_help" className="text-xs text-pacho-navy/50 mt-1">
                Debe marcar la autorización para poder radicar la solicitud.
              </p>
            )
          )}
        </div>

        {/* Botón de Envío */}
        <div className="pt-4">
          <button
            type="submit"
            disabled={loading || !dataConsent}
            className="w-full bg-pacho-green hover:bg-pacho-green-dark text-white font-bold py-3.5 px-6 rounded-md transition-colors text-sm sm:text-base flex items-center justify-center gap-2 focus:outline-none focus:ring-4 focus:ring-pacho-green/30 disabled:opacity-50"
          >
            {loading ? (
              <span>Generando radicado oficial...</span>
            ) : (
              <span>Radicar Solicitud Oficialmente</span>
            )}
          </button>
        </div>
      </form>
      </div>
    </div>
  );
};