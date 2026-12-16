namespace EtellyAI.Core.Models;

/// <summary>
/// Represents a compact learned memory item (CV fact, screenshot insight, or Q&A turn)
/// injected into AI prompts for fast, context-aware answers.
/// </summary>
public sealed record AiMemoryEntry(
    string Kind,
    string Summary,
    DateTimeOffset CreatedAt);
