using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EtellyAI.Core.Api;
using EtellyAI.Core.Models;

namespace EtellyAI.Core.Tests;

public class CoreTests
{
    [Fact]
    public void PromptProfiles_IncludeAllFourExpectedModes()
    {
        Assert.Equal(4, PromptProfile.Defaults.Count);
        Assert.Contains(PromptProfile.Defaults, p => p.Id == "mercor-resume");
        Assert.Contains(PromptProfile.Defaults, p => p.Id == "code-review");
        Assert.Contains(PromptProfile.Defaults, p => p.Id == "rlhf-critique");
        Assert.Contains(PromptProfile.Defaults, p => p.Id == "domain-reasoning");
    }

    [Fact]
    public void CvProfile_ToPromptContext_TrimsAndCapsLength()
    {
        var cv = new CvProfile("resume.pdf", "  " + new string('A', 200) + "  ", DateTimeOffset.UtcNow);
        var context = cv.ToPromptContext(maxChars: 50);

        Assert.Equal(50, context.Length);
        Assert.DoesNotContain(" ", context);
    }

    [Fact]
    public async Task EtellyApiClient_GenerateAnswerAsync_SendsCvAndScreenshotPayload()
    {
        string? capturedBody = null;
        var expected = new TeleprompterResponse(
            Id: "turn-1",
            Question: "Explain idempotency",
            LeadThesis: "Use idempotency keys.",
            Bullets: [new("Keys", "Deduplicate retries.")],
            ClosingCue: "Mention TTL.",
            Timestamp: "21:55");

        var handler = new StubHandler(async req =>
        {
            capturedBody = await req.Content!.ReadAsStringAsync();
            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = JsonContent.Create(expected)
            };
        });

        var client = new EtellyApiClient(new HttpClient(handler) { BaseAddress = new Uri("https://api.etelly.local/") });
        var cv = new CvProfile("emmanuel_cv.pdf", "Senior C# .NET Engineer", DateTimeOffset.UtcNow);
        var png = new byte[] { 0x89, 0x50, 0x4E, 0x47 };

        var result = await client.GenerateAnswerAsync("Explain idempotency", PromptProfile.Defaults[0], cv, png);

        Assert.NotNull(result);
        Assert.Equal("Use idempotency keys.", result!.LeadThesis);
        Assert.NotNull(capturedBody);

        using var doc = JsonDocument.Parse(capturedBody!);
        Assert.Equal("Senior C# .NET Engineer", doc.RootElement.GetProperty("cvContext").GetString());
        Assert.Equal(Convert.ToBase64String(png), doc.RootElement.GetProperty("screenshotBase64").GetString());
    }

    [Fact]
    public void UserOnboardingState_Default_IsNotYetOnboarded()
    {
        var state = UserOnboardingState.Default();
        Assert.False(state.IsOnboarded);
        Assert.Equal("openai/gpt-4o-mini", state.PreferredModel);
        Assert.Null(state.CompletedAt);
    }

    [Fact]
    public void PlanTiers_And_CreditMetering_MatchSpec()
    {
        Assert.Equal(4, PlanTierDefinition.All.Count);
        Assert.Equal(1500, PlanTierDefinition.GetById("free").Credits);
        Assert.Equal(900, PlanTierDefinition.GetById("free").SttCapSeconds);
        Assert.Equal(15000, PlanTierDefinition.GetById("starter").Credits);
        Assert.Equal(25000, PlanTierDefinition.GetById("standard").Credits);
        Assert.Equal(50000, PlanTierDefinition.GetById("pro").Credits);

        Assert.Equal(1.0, CreditMetering.CalculateAnswerBurn(outputTokens: 250));
        Assert.Equal(2.0, CreditMetering.CalculateAnswerBurn(outputTokens: 2000));
        Assert.Equal(6.5, CreditMetering.CalculateAnswerBurn(outputTokens: 1000, hasScreenshot: true));
        Assert.Equal(3.0, CreditMetering.CalculateAnswerBurn(outputTokens: 1000, deepReasoning: true));
        Assert.Equal(1.5, CreditMetering.CalculateAnswerBurn(outputTokens: 1000, inputTokens: 10000));
    }

    [Fact]
    public void AiMemoryEntry_StoresKindAndSummary()
    {
        var now = DateTimeOffset.UtcNow;
        var entry = new AiMemoryEntry("screenshot", "Screen [16:35] Algorithm -> Use sliding window", now);
        Assert.Equal("screenshot", entry.Kind);
        Assert.Contains("sliding window", entry.Summary);
    }

    private sealed class StubHandler(Func<HttpRequestMessage, Task<HttpResponseMessage>> responder) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
            => responder(request);
    }
}
