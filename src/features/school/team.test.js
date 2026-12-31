import { describe, expect, it, vi } from "vitest";
import { cancelInvitation, findByContact, inviteMember, inviteTarget, withInvites } from "./team";

const values = { firstName: " Ravi ", lastName: "Kumar", memberTitle: "", channel: "EMAIL", email: " Ravi@X.in ", countryCode: "+91", number: "" };
const api = (more = {}) => ({
  createInvite: vi.fn(async () => ({ inviteId: "i1", inviteLink: "https://x/invite?token=1", expiresAt: "2030-01-01T00:00:00Z" })),
  linkSchoolMemberInvite: vi.fn(async () => {}),
  revokeInvite: vi.fn(async () => {}),
  removeSchoolMember: vi.fn(async () => {}),
  listInvites: vi.fn(async () => []),
  ...more,
});

describe("school team", () => {
  it("invites and ties the invitation to the school", async () => {
    const calls = api();
    const { member, inviteLink } = await inviteMember(calls, "s1", values);
    expect(calls.createInvite).toHaveBeenCalledWith({
      role: "SCHOOL_MEMBER", channel: "EMAIL", target: "ravi@x.in", firstName: "Ravi", lastName: "Kumar",
    });
    expect(calls.linkSchoolMemberInvite.mock.calls[0].slice(0, 2)).toEqual(["s1", "i1"]);
    expect(member).toMatchObject({ email: "ravi@x.in", status: "INVITED", inviteId: "i1" });
    expect(inviteLink).toContain("token=1");
  });

  it("takes the invitation back when the school can't have it", async () => {
    const full = new Error("full");
    const calls = api({ linkSchoolMemberInvite: vi.fn(async () => Promise.reject(full)) });
    await expect(inviteMember(calls, "s1", values)).rejects.toBe(full);
    expect(calls.revokeInvite).toHaveBeenCalledWith("i1");
  });

  it("cancels an open invitation, never a member who has joined", async () => {
    const pending = api({ listInvites: async () => [{ inviteId: "i1", status: "PENDING" }] });
    expect(await cancelInvitation(pending, "i1")).toBe(true);
    expect(pending.revokeInvite).toHaveBeenCalledWith("i1");
    const accepted = api({ listInvites: async () => [{ inviteId: "i1", status: "ACCEPTED" }] });
    expect(await cancelInvitation(accepted, "i1")).toBe(false);
    expect(accepted.removeSchoolMember).not.toHaveBeenCalled();
    const expired = api({ removeSchoolMember: async () => Promise.reject({ response: { status: 404 } }) });
    expect(await cancelInvitation(expired, "i1")).toBe(true);
    expect(expired.revokeInvite).not.toHaveBeenCalled();
  });

  it("knows expired invitations and used contacts", () => {
    const team = [{ inviteId: "i1", status: "INVITED", whatsapp: "+919876500001" }, { userId: "u", status: "ACTIVE", email: "A@x.in" }];
    expect(withInvites(team, [{ inviteId: "i1", status: "PENDING", expiresAt: "2020-01-01T00:00:00Z" }])[0].status).toBe("EXPIRED");
    expect(withInvites(team, [])[0].status).toBe("INVITED");
    expect(findByContact(team, " a@X.in ")).toBe(team[1]);
    expect(findByContact(team, inviteTarget({ channel: "SMS", countryCode: "+91", number: "9876500001" }))).toBe(team[0]);
    expect(findByContact(team, "b@x.in")).toBeUndefined();
  });
});
