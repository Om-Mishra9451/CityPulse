import { corsHeaders, getAuthenticatedActor, getServiceClient, jsonResponse } from '../_shared/supabase.ts';

interface EscalationPayload {
  action:
    | 'FILE_ACCOUNTABILITY_TICKET'
    | 'REOPEN_ISSUE'
    | 'ASSIGN_OFFICER_SLA'
    | 'LOG_FIELD_INSPECTION'
    | 'MODERATE_ACCOUNTABILITY_TICKET';
  linkedIssueId?: string;
  ticketId?: string;
  failureCategory?:
    | 'NO_ACTION_TAKEN'
    | 'FALSE_RESOLUTION_MARKED'
    | 'FIELD_INSPECTION_NOT_CONDUCTED'
    | 'POOR_QUALITY_REPAIR'
    | 'REPEATEDLY_IGNORED'
    | 'UNPROFESSIONAL_BEHAVIOUR';
  description?: string;
  evidenceNotes?: string;
  evidenceUrl?: string;
  departmentName?: string;
  assignedOfficerId?: string;
  slaHours?: number;
  inspectionStatus?: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'NO_SHOW_REPORTED';
  inspectionFindings?: string;
  beforePhotoUrl?: string;
  afterPhotoUrl?: string;
  ticketResolutionStatus?: 'UNDER_REVIEW' | 'ACTION_ORDERED' | 'RESOLVED' | 'UNSUBSTANTIATED';
  moderatorNotes?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const serviceClient = getServiceClient();
    const actor = await getAuthenticatedActor(req, serviceClient);
    if (!actor) {
      return jsonResponse({ error: 'Unauthorized' }, 401);
    }

    const body = (await req.json()) as EscalationPayload;
    const role = actor.profile?.role || 'CITIZEN';

    if (body.action === 'FILE_ACCOUNTABILITY_TICKET') {
      if (!body.failureCategory || !body.description?.trim()) {
        return jsonResponse({ error: 'failureCategory and description are required.' }, 400);
      }

      // Require evidence note or linked complaint so accountability complaints remain evidence-based
      if (!body.linkedIssueId && !body.evidenceNotes?.trim() && !body.evidenceUrl) {
        return jsonResponse(
          { error: 'Please link an existing infrastructure complaint or attach factual evidence notes/photos.' },
          400
        );
      }

      const { data: ticket, error: ticketErr } = await serviceClient
        .from('accountability_tickets')
        .insert({
          linked_issue_id: body.linkedIssueId || null,
          reporter_id: actor.authUser.id,
          failure_category: body.failureCategory,
          description: body.description.trim(),
          evidence_notes: body.evidenceNotes?.trim() || null,
          evidence_url: body.evidenceUrl || null,
          department_name: body.departmentName || 'Lucknow Municipal Corporation (LMC)',
          assigned_officer_id: body.assignedOfficerId || null,
          status: 'OPEN',
        })
        .select('*')
        .single();

      if (ticketErr) {
        return jsonResponse({ error: ticketErr.message }, 400);
      }

      if (body.linkedIssueId) {
        await serviceClient
          .from('civic_issues')
          .update({
            escalated: true,
            escalation_level: 1,
          })
          .eq('id', body.linkedIssueId);
      }

      return jsonResponse({ ok: true, ticket });
    }

    if (body.action === 'REOPEN_ISSUE') {
      if (!body.linkedIssueId) {
        return jsonResponse({ error: 'linkedIssueId is required.' }, 400);
      }
      const { data: issue } = await serviceClient
        .from('civic_issues')
        .select('id, reporter_id, reopen_count')
        .eq('id', body.linkedIssueId)
        .maybeSingle();

      if (!issue) {
        return jsonResponse({ error: 'Issue not found.' }, 404);
      }
      if (issue.reporter_id !== actor.authUser.id && role !== 'AUTHORITY' && role !== 'SUPER_ADMIN') {
        return jsonResponse({ error: 'Not authorized to reopen this complaint.' }, 403);
      }

      await serviceClient
        .from('civic_issues')
        .update({
          status: 'REOPENED',
          escalated: true,
          reopen_count: (issue.reopen_count ?? 0) + 1,
          escalation_level: 1,
          sla_deadline_at: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        })
        .eq('id', issue.id);

      await serviceClient.from('issue_timeline').insert({
        issue_id: issue.id,
        actor_id: actor.authUser.id,
        event_type: 'CITIZEN_REOPENED',
        message: body.description?.trim() || 'Citizen reopened complaint for further verification/repair.',
      });

      return jsonResponse({ ok: true, issueId: issue.id, status: 'REOPENED' });
    }

    if (body.action === 'ASSIGN_OFFICER_SLA') {
      if (role !== 'AUTHORITY' && role !== 'MUNICIPAL_AUTHORITY' && role !== 'SUPER_ADMIN') {
        return jsonResponse({ error: 'Authority or Super Admin required.' }, 403);
      }
      if (!body.linkedIssueId) {
        return jsonResponse({ error: 'linkedIssueId is required.' }, 400);
      }
      const slaDeadline = new Date(Date.now() + (body.slaHours || 48) * 60 * 60 * 1000).toISOString();

      await serviceClient.from('authority_assignments').insert({
        issue_id: body.linkedIssueId,
        department_name: body.departmentName || 'Lucknow Municipal Corporation (LMC)',
        officer_id: body.assignedOfficerId || actor.authUser.id,
        assigned_by: actor.authUser.id,
        sla_deadline_at: slaDeadline,
      });

      await serviceClient
        .from('civic_issues')
        .update({
          assigned_officer_id: body.assignedOfficerId || actor.authUser.id,
          sla_deadline_at: slaDeadline,
        })
        .eq('id', body.linkedIssueId);

      return jsonResponse({ ok: true, issueId: body.linkedIssueId, slaDeadline });
    }

    if (body.action === 'LOG_FIELD_INSPECTION') {
      if (!['FIELD_WORKER', 'AUTHORITY', 'MUNICIPAL_AUTHORITY', 'SUPER_ADMIN'].includes(role)) {
        return jsonResponse({ error: 'Field worker or authority role required.' }, 403);
      }
      if (!body.linkedIssueId) {
        return jsonResponse({ error: 'linkedIssueId is required.' }, 400);
      }

      const { data: inspection, error: inspErr } = await serviceClient
        .from('field_inspections')
        .insert({
          issue_id: body.linkedIssueId,
          worker_id: actor.authUser.id,
          inspection_status: body.inspectionStatus || 'COMPLETED',
          findings: body.inspectionFindings || 'On-site field inspection logged.',
          before_photo_url: body.beforePhotoUrl || null,
          after_photo_url: body.afterPhotoUrl || null,
          inspected_at: new Date().toISOString(),
        })
        .select('*')
        .single();

      if (inspErr) {
        return jsonResponse({ error: inspErr.message }, 400);
      }

      return jsonResponse({ ok: true, inspection });
    }

    if (body.action === 'MODERATE_ACCOUNTABILITY_TICKET') {
      if (role !== 'AUTHORITY' && role !== 'MUNICIPAL_AUTHORITY' && role !== 'SUPER_ADMIN') {
        return jsonResponse({ error: 'Authority or Super Admin required.' }, 403);
      }
      if (!body.ticketId || !body.ticketResolutionStatus) {
        return jsonResponse({ error: 'ticketId and ticketResolutionStatus are required.' }, 400);
      }

      await serviceClient
        .from('accountability_tickets')
        .update({
          status: body.ticketResolutionStatus,
          moderator_notes: body.moderatorNotes?.trim() || null,
          reviewed_by: actor.authUser.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', body.ticketId);

      return jsonResponse({ ok: true, ticketId: body.ticketId, status: body.ticketResolutionStatus });
    }

    return jsonResponse({ error: 'Unsupported action' }, 400);
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Unexpected escalation error' }, 500);
  }
});
