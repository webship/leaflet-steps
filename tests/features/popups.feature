@popups
Feature: Popups
  A popup opens with a click on its marker, fades in, and the map moves to show it whole; the steps wait for both.

  Scenario: Open, read and close a popup
    Given I am on "/"
    And the map should show no popup
    When I open the popup of the marker "Paris"
    Then the map should show a popup
    And the popup should have the heading "Paris"
    And the popup should read "Capital of France, on the Seine."
    And the popup should not read "Italy"
    When I close the popup
    Then the map should show no popup

  Scenario: A marker of a named map
    Given I am on "/two-maps.html"
    When I click the marker "Louvre" on the "Paris sights" map
    Then the "Paris sights" map should show a popup
    And the popup on the "Paris sights" map should have the heading "Louvre"
    And the popup on the "Paris sights" map should read "The largest art museum"
    And the "Overview" map should show no popup
