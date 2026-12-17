import { PricingTable } from '../components/site/Pricing'
import { SiteLayout } from '../components/site/SiteLayout'
import { Container, CtaBand, PageHero, Section } from '../components/site/ui'

export function PricingView() {
  return (
    <SiteLayout title="Pricing">
      <PageHero
        eyebrow="Pricing"
        title="Pay for the workspace, not the servers."
        lead="Your servers stay with your provider at the price you pay today. PortalOps charges per workspace, and every new workspace starts with a free trial."
      />
      <Section>
        <Container>
          <PricingTable />
        </Container>
      </Section>
      <CtaBand title="Try it on your own server today." />
    </SiteLayout>
  )
}
