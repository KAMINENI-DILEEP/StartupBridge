package com.startupbridge.review;

import org.junit.jupiter.api.Test;

class ReviewWorkflowTest {
    @Test void readinessScoringFixtures() { ReadinessScoringFixtures.main(new String[0]); }
    @Test void readinessV5Fixtures() { ReadinessV5Fixtures.main(new String[0]); }
    @Test void validationQueue() throws Exception { QueueChecks.main(new String[0]); }
    @Test void identityAndAppeals() throws Exception {
        IdentityCheck.main(new String[0]);
    }
    @Test void studentTeams() throws Exception {
        TeamChecks.main(new String[0]);
    }
    @Test void reviewRulesAndDelivery() throws Exception {
        ReviewChecks.main(new String[0]);
    }
}
