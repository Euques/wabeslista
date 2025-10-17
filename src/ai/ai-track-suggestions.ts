'use server';

/**
 * @fileOverview This file defines a Genkit flow for suggesting tracks that mix well together.
 *
 * The flow takes a list of track names as input and returns a list of suggested tracks.
 * - suggestTracks - The main function that triggers the flow.
 * - SuggestTracksInput - The input type for the suggestTracks function.
 * - SuggestTracksOutput - The output type for the suggestTracks function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SuggestTracksInputSchema = z.object({
  trackNames: z.array(z.string()).describe('A list of track names to find compatible songs for.'),
});
export type SuggestTracksInput = z.infer<typeof SuggestTracksInputSchema>;

const SuggestTracksOutputSchema = z.object({
  suggestedTracks: z
    .array(z.string())
    .describe('A list of track names that would mix well with the input tracks.'),
});
export type SuggestTracksOutput = z.infer<typeof SuggestTracksOutputSchema>;

export async function suggestTracks(input: SuggestTracksInput): Promise<SuggestTracksOutput> {
  return suggestTracksFlow(input);
}

const suggestTracksPrompt = ai.definePrompt({
  name: 'suggestTracksPrompt',
  input: {schema: SuggestTracksInputSchema},
  output: {schema: SuggestTracksOutputSchema},
  prompt: `You are a DJ expert. Given the following list of tracks:

{{#each trackNames}}- {{{this}}}\n{{/each}}

Suggest tracks that would mix well with the given tracks. Consider the tempo, key, and genre of the tracks when making your suggestions. Return the suggestions as a list of track names.`,
});

const suggestTracksFlow = ai.defineFlow(
  {
    name: 'suggestTracksFlow',
    inputSchema: SuggestTracksInputSchema,
    outputSchema: SuggestTracksOutputSchema,
  },
  async input => {
    const {output} = await suggestTracksPrompt(input);
    return output!;
  }
);
