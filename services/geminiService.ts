
import { GoogleGenAI } from "@google/genai";
import { AgencyData, LeadStatus } from "../types";

const apiKey = process.env.API_KEY || '';

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey });

export const getAgencyInsights = async (data: AgencyData, query: string): Promise<string> => {
  if (!apiKey) {
    return "API Key no configurada. Por favor configura process.env.API_KEY.";
  }

  const model = "gemini-2.5-flash";
  
  // Calculate pipeline value
  const pipelineValue = data.leads.reduce((acc, lead) => acc + lead.estimatedValue, 0);
  const leadsByStage = data.leads.reduce((acc, lead) => {
    acc[lead.status] = (acc[lead.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  // Prepare a context summary specifically for the LLM
  const context = JSON.stringify({
    totalClients: data.clients.length,
    activeClients: data.clients.filter(c => c.isActive).length,
    totalMonthlyRevenue: data.clients.filter(c => c.isActive).reduce((acc, c) => acc + c.monthlyFee, 0),
    pipelineStats: {
        totalValue: pipelineValue,
        leadsCount: data.leads.length,
        breakdown: leadsByStage
    },
    projects: data.projects.map(p => ({
      name: p.name,
      status: p.status,
      service: p.serviceType,
      owner: data.team.find(t => t.id === p.ownerId)?.name || 'Sin asignar'
    })),
    team: data.team.map(t => t.name)
  });

  const prompt = `
    Actúa como un consultor experto de negocios para una agencia de marketing digital.
    Aquí tienes los datos actuales de la agencia en formato JSON:
    ${context}

    Pregunta del usuario: "${query}"

    Responde de manera concisa, profesional y estratégica. Usa formato Markdown.
    Si la pregunta es general, menciona oportunidades en el pipeline de ventas (Leads) además de los proyectos actuales.
  `;

  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: prompt,
    });
    return response.text || "No se pudo generar una respuesta.";
  } catch (error) {
    console.error("Error calling Gemini:", error);
    return "Hubo un error al consultar a tu asistente inteligente.";
  }
};

export const generateClientEmail = async (clientName: string, contextStatus: string, tone: 'formal' | 'casual', type: 'project' | 'sales' = 'project'): Promise<string> => {
  if (!apiKey) return "API Key faltante.";

  let prompt = "";

  if (type === 'project') {
      prompt = `
        Escribe un correo electrónico corto para el cliente "${clientName}".
        El motivo es actualizar sobre el estado del proyecto, que está actualmente: "${contextStatus}".
        Tono: ${tone}.
        No incluyas asunto, solo el cuerpo del correo.
      `;
  } else {
      prompt = `
        Escribe un correo de seguimiento de ventas para el prospecto "${clientName}".
        El lead está en la etapa de: "${contextStatus}".
        El objetivo es moverlos a la siguiente etapa o cerrar la venta.
        Tono: Persuasivo pero profesional.
        No incluyas asunto, solo el cuerpo del correo.
      `;
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });
    return response.text || "";
  } catch (error) {
    return "Error generando correo.";
  }
};
