"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ApiError } from "../../lib/api";
import {
  createService,
  listServices,
  updateService,
  type Service,
} from "../../lib/services";

interface FormState {
  name: string;
  returnDays: string;
  messageTemplate: string;
}

const EMPTY_FORM: FormState = { name: "", returnDays: "", messageTemplate: "" };

export default function ServicesPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  async function refresh() {
    setLoading(true);
    setListError(null);
    try {
      const { services } = await listServices();
      setServices(services);
    } catch (err) {
      setListError(err instanceof ApiError ? err.message : "Falha ao carregar serviços.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  function startEdit(service: Service) {
    setEditingId(service.id);
    setForm({
      name: service.name,
      returnDays: String(service.returnDays),
      messageTemplate: service.messageTemplate,
    });
    setFormError(null);
    setWarnings([]);
  }

  function resetForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    setWarnings([]);

    const returnDays = Number(form.returnDays);
    if (!form.name.trim()) {
      setFormError("Nome é obrigatório.");
      return;
    }
    if (!Number.isInteger(returnDays) || returnDays <= 0) {
      setFormError("Prazo de retorno (dias) deve ser um número inteiro maior que zero.");
      return;
    }
    if (!form.messageTemplate.trim()) {
      setFormError("Template da mensagem é obrigatório.");
      return;
    }

    setSubmitting(true);
    try {
      const input = { name: form.name, returnDays, messageTemplate: form.messageTemplate };
      const result = editingId
        ? await updateService(editingId, input)
        : await createService(input);

      resetForm();
      setWarnings(result.warnings?.length ? result.warnings : []);
      await refresh();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Falha ao salvar serviço.");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive(service: Service) {
    try {
      await updateService(service.id, { active: !service.active });
      await refresh();
    } catch (err) {
      setListError(err instanceof ApiError ? err.message : "Falha ao atualizar serviço.");
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold">Serviços</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Defina o prazo de retorno (em dias) e o template de mensagem de cada serviço.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 rounded-lg border border-black/10 p-4 dark:border-white/10"
      >
        <h2 className="font-medium">{editingId ? "Editar serviço" : "Novo serviço"}</h2>

        <label className="flex flex-col gap-1 text-sm">
          <span>Nome</span>
          <input
            className="rounded border border-black/15 bg-transparent px-3 py-2 dark:border-white/20"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span>Prazo de retorno (dias)</span>
          <input
            type="number"
            min={1}
            className="rounded border border-black/15 bg-transparent px-3 py-2 dark:border-white/20"
            value={form.returnDays}
            onChange={(e) => setForm((f) => ({ ...f, returnDays: e.target.value }))}
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Template da mensagem (use {"{nome}"}, {"{servico}"}, {"{dias}"})
          <textarea
            rows={3}
            className="rounded border border-black/15 bg-transparent px-3 py-2 dark:border-white/20"
            value={form.messageTemplate}
            onChange={(e) => setForm((f) => ({ ...f, messageTemplate: e.target.value }))}
          />
        </label>

        {formError && <p className="text-sm text-red-600 dark:text-red-400">{formError}</p>}
        {warnings.map((warning) => (
          <p key={warning} className="text-sm text-amber-600 dark:text-amber-400">
            ⚠ {warning}
          </p>
        ))}

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={submitting}
            className="rounded bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
          >
            {editingId ? "Salvar alterações" : "Criar serviço"}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                resetForm();
                setWarnings([]);
              }}
              className="rounded border border-black/15 px-4 py-2 text-sm dark:border-white/20"
            >
              Cancelar
            </button>
          )}
        </div>
      </form>

      <div>
        <h2 className="mb-2 font-medium">Serviços cadastrados</h2>
        {loading && <p className="text-sm text-zinc-500">Carregando...</p>}
        {listError && <p className="text-sm text-red-600 dark:text-red-400">{listError}</p>}
        {!loading && !listError && services.length === 0 && (
          <p className="text-sm text-zinc-500">Nenhum serviço cadastrado ainda.</p>
        )}
        {services.length > 0 && (
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-black/10 text-left dark:border-white/10">
                <th className="py-2 pr-2">Nome</th>
                <th className="py-2 pr-2">Prazo (dias)</th>
                <th className="py-2 pr-2">Status</th>
                <th className="py-2 pr-2">Ações</th>
              </tr>
            </thead>
            <tbody>
              {services.map((service) => (
                <tr key={service.id} className="border-b border-black/5 dark:border-white/5">
                  <td className="py-2 pr-2">{service.name}</td>
                  <td className="py-2 pr-2">{service.returnDays}</td>
                  <td className="py-2 pr-2">
                    <span
                      className={
                        service.active
                          ? "text-green-600 dark:text-green-400"
                          : "text-zinc-500"
                      }
                    >
                      {service.active ? "Ativo" : "Inativo"}
                    </span>
                  </td>
                  <td className="flex gap-3 py-2 pr-2">
                    <button
                      type="button"
                      className="underline"
                      onClick={() => startEdit(service)}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="underline"
                      onClick={() => toggleActive(service)}
                    >
                      {service.active ? "Desativar" : "Ativar"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
